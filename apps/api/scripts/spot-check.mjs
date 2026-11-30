// Independent spot-check: fetch NASA POWER directly, recompute every number the app shows with
// separate code, and compare it with what our API returns. It imports nothing from src/, so a bug
// in the app's maths cannot hide behind the same bug here.
//
//   node apps/api/scripts/spot-check.mjs [locationId ...]       (default: 1 29 5)
//   API_URL=http://localhost:4000/api/v1 node apps/api/scripts/spot-check.mjs
//
// Needs the API running (it reads the stored numbers from there) and internet access to NASA.

const API_URL = process.env.API_URL ?? 'http://localhost:4000/api/v1';
const NASA_URL = 'https://power.larc.nasa.gov/api/temporal/monthly/point';
const PARAMETERS = {
  temperature: 'T2M',
  precipitation: 'PRECTOTCORR',
  humidity: 'RH2M',
  wind: 'WS10M',
  solar: 'ALLSKY_SFC_SW_DWN',
};
const BASELINE = [1991, 2020];
const MIN_YTD_MONTHS = 3;
const MIN_TREND_YEARS = 15;
// What the app shows: digits for a value, and for an anomaly (apps/mobile/src/features/climate/present.ts).
const DIGITS = {
  temperature: [1, 1],
  precipitation: [0, 0],
  humidity: [0, 1],
  wind: [1, 2],
  solar: [1, 2],
};
// The API keeps six decimals, so anything beyond float noise is a real difference.
const TOLERANCE = 0.00001;

const ids = process.argv.slice(2).map(Number);
const locationIds = ids.length > 0 ? ids : [1, 29, 5];

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const daysInMonth = (year, month) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();
const mean = values => values.reduce((a, b) => a + b, 0) / values.length;

// Same rule as the app: half up. toFixed(1) would turn 27.65 into "27.6".
function show(value, digits) {
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  return (rounded === 0 ? 0 : rounded).toFixed(digits);
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${response.status} ${url}`);
  }
  return response.json();
}

// { year: { month: value } } with fill values dropped. Rain becomes mm per month.
function monthlySeries(nasa, variable) {
  const raw = nasa.properties.parameter[PARAMETERS[variable]];
  const fill = nasa.header.fill_value;
  const byYear = {};
  for (const [key, value] of Object.entries(raw)) {
    const year = Number(key.slice(0, 4));
    const month = Number(key.slice(4));
    if (month < 1 || month > 12 || value === fill) {
      continue;
    }
    byYear[year] ??= {};
    byYear[year][month] =
      variable === 'precipitation' ? value * daysInMonth(year, month) : value;
  }
  return byYear;
}

const isComplete = months =>
  months !== undefined && Object.keys(months).length === 12;
// A year's value: mean of the months, or the total for rain.
const periodValue = (months, variable) =>
  variable === 'precipitation'
    ? months.reduce((a, b) => a + b, 0)
    : mean(months);

function recompute(nasa, variable) {
  const series = monthlySeries(nasa, variable);
  const years = Object.keys(series)
    .map(Number)
    .sort((a, b) => a - b);
  const complete = years.filter(year => isComplete(series[year]));
  const annual = year => periodValue(Object.values(series[year]), variable);

  const baselineYears = [];
  for (let year = BASELINE[0]; year <= BASELINE[1]; year += 1) {
    baselineYears.push(year);
  }
  const baselineOk = baselineYears.every(year => isComplete(series[year]));
  const baseline = baselineOk ? mean(baselineYears.map(annual)) : null;

  const latestYear = years[years.length - 1];
  const latestMonths = Object.keys(series[latestYear])
    .map(Number)
    .sort((a, b) => a - b);
  const result = {
    baseline,
    latestYear,
    latestMonth: latestMonths[latestMonths.length - 1],
  };

  if (
    !isComplete(series[latestYear]) &&
    latestMonths.length >= MIN_YTD_MONTHS &&
    baselineOk
  ) {
    const sameMonths = year =>
      periodValue(
        latestMonths.map(m => series[year][m]),
        variable
      );
    result.currentKind = 'year_to_date';
    result.current = sameMonths(latestYear);
    result.currentBaseline = mean(baselineYears.map(sameMonths));
    result.currentAnomaly = result.current - result.currentBaseline;
  }

  const lastYear = complete[complete.length - 1];
  if (lastYear !== undefined) {
    const months = series[lastYear];
    const entries = Object.entries(months).map(([m, v]) => [Number(m), v]);
    const highest = entries.reduce((a, b) => (b[1] > a[1] ? b : a));
    const lowest = entries.reduce((a, b) => (b[1] < a[1] ? b : a));
    result.lastYear = {
      year: lastYear,
      value: annual(lastYear),
      anomaly: baselineOk ? annual(lastYear) - baseline : null,
      highest,
      lowest,
    };
  }

  if (complete.length >= MIN_TREND_YEARS) {
    const xs = complete;
    const ys = complete.map(annual);
    const mx = mean(xs);
    const my = mean(ys);
    const slope =
      xs.reduce((sum, x, i) => sum + (x - mx) * (ys[i] - my), 0) /
      xs.reduce((sum, x) => sum + (x - mx) ** 2, 0);
    result.trend = {
      perDecade: slope * 10,
      from: complete[0],
      to: complete[complete.length - 1],
    };
  }
  return result;
}

const rows = [];
function check(location, variable, field, ours, truth, digits) {
  const row = { location, variable, field, ours, truth, status: 'ok' };
  if (ours === undefined || truth === undefined || truth === null) {
    row.status =
      ours === undefined && (truth === undefined || truth === null)
        ? 'ok'
        : 'MISSING';
  } else {
    row.diff = ours - truth;
    if (Math.abs(row.diff) > TOLERANCE) {
      row.status = 'DRIFT';
    }
    if (digits !== undefined) {
      row.shownByApp = show(ours, digits);
      row.shownTrue = show(truth, digits);
      if (row.shownByApp !== row.shownTrue && row.status === 'ok') {
        row.status = 'ROUNDING';
      }
    }
  }
  rows.push(row);
}

async function main() {
  const popular = (await getJson(`${API_URL}/locations/popular`)).data;
  let first = true;
  for (const id of locationIds) {
    const place = popular.find(l => l.id === id);
    if (!place) {
      throw new Error(
        `Location ${id} is not in /locations/popular; pick another id.`
      );
    }
    if (!first) {
      await sleep(1200);
    }
    first = false;
    const endYear = new Date().getUTCFullYear();
    const url = `${NASA_URL}?${new URLSearchParams({
      parameters: Object.values(PARAMETERS).join(','),
      community: 'RE',
      longitude: String(place.lon),
      latitude: String(place.lat),
      start: '1981',
      end: String(endYear),
      format: 'JSON',
    })}`;
    const nasa = await getJson(url);
    const api = (
      await getJson(`${API_URL}/climate/indicators?locationId=${id}`)
    ).data;
    const label = `${place.name} (${id})`;
    console.log(
      `${label}: NASA grid ${nasa.geometry.coordinates.join(', ')} · units ` +
        Object.entries(PARAMETERS)
          .map(
            ([v, p]) =>
              `${v}=${nasa.parameters[p].units}→${api.variables[v].unit}`
          )
          .join(' ')
    );

    for (const variable of Object.keys(PARAMETERS)) {
      const mine = recompute(nasa, variable);
      const theirs = api.variables[variable];
      const [valueDigits, anomalyDigits] = DIGITS[variable];

      check(
        label,
        variable,
        'baseline',
        theirs.baseline?.value,
        mine.baseline,
        valueDigits
      );
      const latest = `${mine.latestYear}-${String(mine.latestMonth).padStart(
        2,
        '0'
      )}`;
      rows.push({
        location: label,
        variable,
        field: 'latest month',
        ours: theirs.latestMonth,
        truth: latest,
        status: theirs.latestMonth === latest ? 'ok' : 'DRIFT',
      });
      if (mine.current !== undefined) {
        check(
          label,
          variable,
          'current',
          theirs.current?.value,
          mine.current,
          valueDigits
        );
        check(
          label,
          variable,
          'current baseline',
          theirs.current?.baselineSamePeriod,
          mine.currentBaseline,
          valueDigits
        );
        check(
          label,
          variable,
          'current anomaly',
          theirs.current?.anomaly,
          mine.currentAnomaly,
          anomalyDigits
        );
      }
      if (mine.lastYear) {
        const year = theirs.lastCompleteYear;
        check(
          label,
          variable,
          `${mine.lastYear.year} value`,
          year?.value,
          mine.lastYear.value,
          valueDigits
        );
        check(
          label,
          variable,
          `${mine.lastYear.year} anomaly`,
          year?.anomaly,
          mine.lastYear.anomaly,
          anomalyDigits
        );
        check(
          label,
          variable,
          'highest month',
          year?.highest.value,
          mine.lastYear.highest[1],
          valueDigits
        );
        check(
          label,
          variable,
          'lowest month',
          year?.lowest.value,
          mine.lastYear.lowest[1],
          valueDigits
        );
      }
      if (mine.trend) {
        check(
          label,
          variable,
          'trend / decade',
          theirs.trend?.perDecade,
          mine.trend.perDecade,
          anomalyDigits + 1
        );
      }
    }
  }

  const bad = rows.filter(row => row.status !== 'ok');
  console.log(`\n${rows.length} numbers compared, ${bad.length} differ.`);
  for (const row of bad) {
    console.log(
      `${row.status.padEnd(8)} ${row.location} ${row.variable} ${row.field}: ` +
        `API ${row.ours} vs recomputed ${row.truth}` +
        (row.shownByApp === undefined
          ? ''
          : ` (app shows ${row.shownByApp}, true ${row.shownTrue})`)
    );
  }
  process.exitCode = bad.length > 0 ? 1 : 0;
}

main().catch(error => {
  console.error(error);
  process.exitCode = 2;
});
