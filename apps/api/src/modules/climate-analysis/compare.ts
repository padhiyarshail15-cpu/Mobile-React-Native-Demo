import { roundForApi } from './analysis';
import type { ClimateLocation } from './analysis.types';
import type {
  ClimateComparison,
  CompareResult,
  CompareRow,
  CompareVariable,
  ComparedLocation,
  PlaceSummary,
} from './compare.types';
import { placeName } from './insight';
import type { ClimateTimeseries } from './timeseries.types';

interface VariableWords {
  noun: string;
  higher: string;
  lower: string;
  // Digits for a value, and for a difference between two values.
  valueDecimals: number;
  differenceDecimals: number;
  // A difference smaller than this is called "about the same".
  close: number;
}

const WORDS: Record<CompareVariable, VariableWords> = {
  temperature: {
    noun: 'average temperature',
    higher: 'warmer',
    lower: 'cooler',
    valueDecimals: 1,
    differenceDecimals: 1,
    close: 0.25,
  },
  precipitation: {
    noun: 'total rainfall',
    higher: 'wetter',
    lower: 'drier',
    valueDecimals: 0,
    differenceDecimals: 0,
    close: 10,
  },
  humidity: {
    noun: 'average relative humidity',
    higher: 'more humid',
    lower: 'less humid',
    valueDecimals: 0,
    differenceDecimals: 1,
    close: 1,
  },
};

// Math.round rounds halves up (27.65 → 27.7); toFixed would give 27.6 because 27.65 is stored as 27.6499…
const round = (value: number, digits: number): number =>
  Math.round(value * 10 ** digits) / 10 ** digits;

const show = (value: number, digits: number, unit: string): string =>
  `${round(value, digits).toFixed(digits)}${unit === '%' ? '' : ' '}${unit}`;

type SharedRow = CompareRow & { a: number; b: number; difference: number };

// Why two series cannot be compared fairly. Empty means they can.
function findReasons(a: ClimateTimeseries, b: ClimateTimeseries): string[] {
  const reasons: string[] = [];

  for (const series of [a, b]) {
    // Provenance without a first month means no real value in the range: there is no data.
    if (!series.provenance || series.provenance.periodStart === null) {
      reasons.push(
        `There is no ${series.variable} data for ${series.location.name} from ${series.from} to ${series.to}.`
      );
    } else if (!series.baseline) {
      reasons.push(
        `The ${series.provenance.baseline} baseline for ${series.location.name} is incomplete, so its ${series.variable} cannot be compared.`
      );
    }
  }
  if (!a.provenance || !b.provenance || !a.baseline || !b.baseline) {
    return reasons;
  }

  if (a.unit !== b.unit) {
    reasons.push(
      `The units differ: ${a.unit} for ${a.location.name} and ${b.unit} for ${b.location.name}.`
    );
  }
  const same = (key: 'sourceName' | 'variable' | 'dataType') =>
    a.provenance?.[key] === b.provenance?.[key];
  if (!same('sourceName') || !same('variable') || !same('dataType')) {
    reasons.push(
      `The datasets differ: ${a.provenance.sourceName} ${a.provenance.dataType} for ${a.location.name} and ${b.provenance.sourceName} ${b.provenance.dataType} for ${b.location.name}.`
    );
  }
  if (a.baseline.period !== b.baseline.period) {
    reasons.push(
      `The baseline periods differ: ${a.baseline.period} and ${b.baseline.period}.`
    );
  }
  if (a.granularity !== b.granularity) {
    reasons.push('The two series do not use the same time step.');
  }
  return reasons;
}

// Differences that do not stop the comparison but change how to read it.
function findDifferences(
  a: ComparedLocation,
  b: ComparedLocation,
  shared: SharedRow[]
): string[] {
  const differences: string[] = [];

  for (const location of [a, b]) {
    if (location.level !== 'city') {
      differences.push(
        `${location.name} is shown by one representative point, not an average over the whole ${location.level}.`
      );
    }
  }
  if (a.level !== b.level) {
    differences.push(
      `${a.name} is a ${a.level} and ${b.name} is a ${b.level}, so the two places are not the same kind of area.`
    );
  }
  if (a.resolution !== b.resolution) {
    differences.push(
      `The grid cells differ in size: ${a.resolution} for ${a.name} and ${b.resolution} for ${b.name}.`
    );
  }
  // Two points in one grid cell get the same stored numbers, so there is nothing to compare.
  if (shared.length >= 2 && shared.every(row => row.difference === 0)) {
    differences.push(
      `Both places have the same value in every year compared. They probably fall in the same grid cell (${a.resolution}), so this data cannot tell them apart.`
    );
  }
  return differences;
}

// A difference between two relative humidities is in percentage points, not percent.
function showDifference(
  value: number,
  words: VariableWords,
  unit: string
): string {
  return unit === '%'
    ? `${round(value, words.differenceDecimals).toFixed(
        words.differenceDecimals
      )} percentage points`
    : show(value, words.differenceDecimals, unit);
}

function anomalyPhrase(
  anomaly: number,
  words: VariableWords,
  unit: string
): string {
  if (Math.abs(anomaly) < words.close) {
    return 'close to average';
  }
  return `${showDifference(Math.abs(anomaly), words, unit)} ${
    anomaly > 0 ? 'above' : 'below'
  } average`;
}

function buildTakeaway(
  variable: CompareVariable,
  unit: string,
  period: string,
  latest: SharedRow,
  a: ComparedLocation,
  b: ComparedLocation,
  summaries: [PlaceSummary, PlaceSummary]
): string {
  const words = WORDS[variable];
  const nameA = placeName(a);
  const nameB = placeName(b);
  const difference = latest.difference;

  const first = `In ${latest.period}, the ${words.noun} was ${show(
    latest.a,
    words.valueDecimals,
    unit
  )} in ${nameA} and ${show(latest.b, words.valueDecimals, unit)} in ${nameB}`;
  const ending =
    Math.abs(difference) < words.close
      ? ', about the same.'
      : `, so ${nameB} was ${showDifference(
          Math.abs(difference),
          words,
          unit
        )} ${difference > 0 ? words.higher : words.lower} than ${nameA}.`;

  const second = ` Compared with the ${period} average for each place, ${nameA} was ${anomalyPhrase(
    summaries[0].anomaly,
    words,
    unit
  )} and ${nameB} was ${anomalyPhrase(summaries[1].anomaly, words, unit)}.`;

  return `${first}${ending}${second}`;
}

function toCompared(
  location: ClimateLocation,
  resolution: string
): ComparedLocation {
  return { ...location, resolution };
}

// Pure: two yearly series for the same years in, one comparison (or the reasons it is not fair) out.
// Nothing is forced: a place with no data, a different dataset or no common year is refused.
export function compareSeries(
  variable: CompareVariable,
  a: ClimateTimeseries,
  b: ClimateTimeseries
): CompareResult {
  const reasons = findReasons(a, b);

  const rows: CompareRow[] = a.points.map((pointA, index) => {
    const valueA = pointA.value;
    const valueB = b.points[index]?.value ?? null;
    return {
      period: pointA.period,
      a: valueA,
      b: valueB,
      difference:
        valueA !== null && valueB !== null
          ? roundForApi(valueB - valueA)
          : null,
    };
  });
  const shared = rows.filter(
    (row): row is SharedRow => row.difference !== null
  );

  if (reasons.length === 0 && shared.length === 0) {
    reasons.push(
      `No year from ${a.from} to ${a.to} has a value for both places.`
    );
  }
  if (reasons.length > 0) {
    return { ok: false, reasons };
  }

  const { provenance, baseline: baselineA } = a;
  const baselineB = b.baseline;
  const latest = shared[shared.length - 1];
  if (!provenance || !b.provenance || !baselineA || !baselineB) {
    // findReasons has already refused every one of these cases.
    throw new Error('Compatible series must have provenance and a baseline');
  }

  const locationA = toCompared(a.location, provenance.spatialResolution);
  const locationB = toCompared(b.location, b.provenance.spatialResolution);
  const summary = (
    location: ClimateLocation,
    baseline: number,
    value: number
  ): PlaceSummary => ({
    locationId: location.id,
    baseline,
    year: Number(latest.period),
    value,
    anomaly: roundForApi(value - baseline),
  });
  const summaries: [PlaceSummary, PlaceSummary] = [
    summary(a.location, baselineA.value, latest.a),
    summary(b.location, baselineB.value, latest.b),
  ];

  const comparison: ClimateComparison = {
    variable,
    unit: a.unit,
    baseline: { period: baselineA.period },
    from: a.from,
    to: a.to,
    overlap: {
      from: Number(shared[0].period),
      to: Number(latest.period),
      years: shared.length,
    },
    locations: [locationA, locationB],
    points: rows,
    summaries,
    differences: findDifferences(locationA, locationB, shared),
    takeaway: buildTakeaway(
      variable,
      a.unit,
      baselineA.period,
      latest,
      locationA,
      locationB,
      summaries
    ),
    provenance,
  };
  return { ok: true, comparison };
}
