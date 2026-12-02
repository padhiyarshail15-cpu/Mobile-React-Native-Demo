import type { ClimateVariable } from '../../providers/nasa-power/datasets';

import type {
  CurrentPeriod,
  ExtremeMonth,
  MonthValue,
  Trend,
  VariableAnalysis,
  YearResult,
} from './analysis.types';

// Pure functions: monthly numbers in, climate numbers out. No database, no clock, no network.
// Every rule here comes from docs/climatelens/NASA_POWER_SPIKE.md.

export const BASELINE_START_YEAR = 1991;
export const BASELINE_END_YEAR = 2020;
export const BASELINE_LABEL = '1991–2020';

// With fewer real months than this, "year to date" is too noisy to headline (January is one month).
export const MIN_YEAR_TO_DATE_MONTHS = 3;
export const MIN_TREND_YEARS = 15;

export const TREND_METHOD =
  'Straight-line fit (least squares) through the annual values, computed by ClimateLens';

// What the numbers are called on screen. Precipitation is a TOTAL in mm (NASA's mm/day times the days).
export const DISPLAY_UNITS: Record<ClimateVariable, string> = {
  temperature: '°C',
  precipitation: 'mm',
  humidity: '%',
  wind: 'm/s',
  solar: 'kWh/m²/day',
};

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const ALL_MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
export const BASELINE_YEARS = Array.from(
  { length: BASELINE_END_YEAR - BASELINE_START_YEAR + 1 },
  (_, i) => BASELINE_START_YEAR + i
);

// year -> month -> real value. Months without a real value are simply absent.
type YearMonths = Map<number, Map<number, number>>;

// The API keeps six decimals. It must not round to what the screen shows: the app rounds once for display,
// and rounding twice is wrong (3.5452 → 3.55 → "3.6", but the true value shows as "3.5").
// Six decimals only removes floating-point noise such as 3.5452500000000007.
const API_DECIMALS = 6;

export const roundForApi = (value: number): number =>
  // "+ 0" turns -0 into 0, so a tiny negative never prints as "-0".
  Math.round(value * 10 ** API_DECIMALS) / 10 ** API_DECIMALS + 0;

const mean = (values: number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

export const monthKey = (year: number, month: number): string =>
  `${year}-${String(month).padStart(2, '0')}`;

// month is 1-12. Date.UTC(year, month, 0) is "day 0 of the next month", i.e. the last day of this one.
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function indexMonths(months: MonthValue[]): YearMonths {
  const index: YearMonths = new Map();
  for (const { year, month, value } of months) {
    if (value === null) {
      continue;
    }
    let inYear = index.get(year);
    if (!inYear) {
      inYear = new Map();
      index.set(year, inYear);
    }
    inYear.set(month, value);
  }
  return index;
}

// Precipitation arrives as mm per day, so a month's rain is value x days in that month.
function monthAmount(
  variable: ClimateVariable,
  year: number,
  month: number,
  raw: number
): number {
  return variable === 'precipitation' ? raw * daysInMonth(year, month) : raw;
}

// The value of a set of months in one year: the mean, or for precipitation the total in mm.
// Every month must have a real value; callers only pass months they have checked.
export function periodValue(
  variable: ClimateVariable,
  year: number,
  inYear: Map<number, number>,
  months: number[]
): number {
  let sum = 0;
  for (const month of months) {
    const raw = inYear.get(month);
    if (raw === undefined) {
      throw new Error(`No value for ${monthKey(year, month)}`);
    }
    sum += monthAmount(variable, year, month, raw);
  }
  return variable === 'precipitation' ? sum : sum / months.length;
}

// A year counts only when all 12 months are real, so a partial year never gets an annual value.
export function completeYears(index: YearMonths): number[] {
  return [...index.entries()]
    .filter(([, inYear]) => ALL_MONTHS.every(month => inYear.has(month)))
    .map(([year]) => year)
    .sort((a, b) => a - b);
}

function monthBounds(index: YearMonths) {
  let first: { year: number; month: number } | null = null;
  let latest: { year: number; month: number } | null = null;
  for (const [year, inYear] of index) {
    for (const month of inYear.keys()) {
      if (
        !first ||
        year < first.year ||
        (year === first.year && month < first.month)
      ) {
        first = { year, month };
      }
      if (
        !latest ||
        year > latest.year ||
        (year === latest.year && month > latest.month)
      ) {
        latest = { year, month };
      }
    }
  }
  return { first, latest };
}

// Ordinary least squares slope: how much y changes per 1 of x.
export function slope(points: Array<{ x: number; y: number }>): number {
  const meanX = mean(points.map(p => p.x));
  const meanY = mean(points.map(p => p.y));
  let covariance = 0;
  let variance = 0;
  for (const { x, y } of points) {
    covariance += (x - meanX) * (y - meanY);
    variance += (x - meanX) ** 2;
  }
  return covariance / variance;
}

function periodLabel(months: number, year: number): string {
  return months === 1
    ? `${MONTH_NAMES[0]} ${year}`
    : `${MONTH_NAMES[0]}–${MONTH_NAMES[months - 1]} ${year}`;
}

function yearResult(
  variable: ClimateVariable,
  year: number,
  inYear: Map<number, number>,
  baseline: number
): YearResult {
  const value = periodValue(variable, year, inYear, ALL_MONTHS);
  const amounts: ExtremeMonth[] = ALL_MONTHS.map(month => ({
    month,
    value: monthAmount(variable, year, month, inYear.get(month) as number),
  }));
  const highest = amounts.reduce((a, b) => (b.value > a.value ? b : a));
  const lowest = amounts.reduce((a, b) => (b.value < a.value ? b : a));
  return {
    year,
    value: roundForApi(value),
    anomaly: roundForApi(value - baseline),
    highest: { month: highest.month, value: roundForApi(highest.value) },
    lowest: { month: lowest.month, value: roundForApi(lowest.value) },
    range: roundForApi(highest.value - lowest.value),
  };
}

// Everything the app needs for ONE variable at ONE place, from its monthly values.
export function analyseVariable(
  variable: ClimateVariable,
  months: MonthValue[]
): VariableAnalysis {
  const unit = DISPLAY_UNITS[variable];
  const index = indexMonths(months);
  const { first, latest } = monthBounds(index);

  if (!first || !latest) {
    return {
      variable,
      available: false,
      reason: 'no_data',
      unit,
      firstMonth: null,
      latestMonth: null,
    };
  }
  const firstMonth = monthKey(first.year, first.month);
  const latestMonth = monthKey(latest.year, latest.month);

  const years = completeYears(index);
  const annual = new Map(
    years.map(year => [
      year,
      periodValue(
        variable,
        year,
        index.get(year) as Map<number, number>,
        ALL_MONTHS
      ),
    ])
  );

  // The baseline must be whole. A gap would quietly change what "normal" means, so we say so instead.
  if (!BASELINE_YEARS.every(year => annual.has(year))) {
    return {
      variable,
      available: false,
      reason: 'baseline_incomplete',
      unit,
      firstMonth,
      latestMonth,
    };
  }
  const baseline = mean(BASELINE_YEARS.map(year => annual.get(year) as number));

  const lastYear = years[years.length - 1];
  const lastCompleteYear = yearResult(
    variable,
    lastYear,
    index.get(lastYear) as Map<number, number>,
    baseline
  );

  // An unfinished year exists when the latest real month belongs to a year that is not complete.
  const latestInYear = index.get(latest.year) as Map<number, number>;
  const unfinished = !annual.has(latest.year);
  let monthsSoFar = 0;
  while (latestInYear.has(monthsSoFar + 1)) {
    monthsSoFar += 1;
  }

  let current: CurrentPeriod;
  if (unfinished && monthsSoFar >= MIN_YEAR_TO_DATE_MONTHS) {
    const monthsToCompare = ALL_MONTHS.slice(0, monthsSoFar);
    const value = periodValue(
      variable,
      latest.year,
      latestInYear,
      monthsToCompare
    );
    // The SAME months of every baseline year, so a part-year is never compared with a full year.
    const baselineSamePeriod = mean(
      BASELINE_YEARS.map(year =>
        periodValue(
          variable,
          year,
          index.get(year) as Map<number, number>,
          monthsToCompare
        )
      )
    );
    current = {
      kind: 'year_to_date',
      label: periodLabel(monthsSoFar, latest.year),
      year: latest.year,
      months: monthsSoFar,
      value: roundForApi(value),
      baselineSamePeriod: roundForApi(baselineSamePeriod),
      anomaly: roundForApi(value - baselineSamePeriod),
    };
  } else {
    current = {
      kind: 'last_complete_year',
      label: String(lastYear),
      year: lastYear,
      months: 12,
      value: lastCompleteYear.value,
      baselineSamePeriod: roundForApi(baseline),
      anomaly: lastCompleteYear.anomaly,
      ...(unfinished
        ? {
            fallbackReason: 'too_few_months' as const,
            partialYear: latest.year,
          }
        : {}),
    };
  }

  let trend: Trend | undefined;
  if (years.length >= MIN_TREND_YEARS) {
    trend = {
      perDecade: roundForApi(
        slope(years.map(year => ({ x: year, y: annual.get(year) as number }))) *
          10
      ),
      fromYear: years[0],
      toYear: lastYear,
      years: years.length,
      method: TREND_METHOD,
    };
  }

  return {
    variable,
    available: true,
    unit,
    firstMonth,
    latestMonth,
    baseline: {
      period: `${BASELINE_START_YEAR}–${BASELINE_END_YEAR}`,
      value: roundForApi(baseline),
      years: BASELINE_YEARS.length,
    },
    current,
    lastCompleteYear,
    trend,
  };
}
