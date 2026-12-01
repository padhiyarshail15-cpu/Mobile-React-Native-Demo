import type { ClimateVariable } from '../../providers/nasa-power/datasets';

import {
  ALL_MONTHS,
  DISPLAY_UNITS,
  analyseVariable,
  indexMonths,
  monthKey,
  periodValue,
  roundForApi,
} from './analysis';
import type { ClimateLocation, MonthValue } from './analysis.types';
import { buildProvenance } from './indicators';
import type { DatasetInfo, RetrievalInfo } from './indicators.types';
import type {
  ClimateTimeseries,
  Granularity,
  SeriesPoint,
} from './timeseries.types';

export interface TimeseriesInput {
  location: ClimateLocation;
  variable: ClimateVariable;
  granularity: Granularity;
  from: number;
  to: number;
  // Must include the baseline years (1991-2020), or the baseline comes out null.
  months: MonthValue[];
  dataset: DatasetInfo | undefined;
  retrieval: RetrievalInfo | undefined;
}

type YearMonths = ReturnType<typeof indexMonths>;

function yearPoint(
  variable: ClimateVariable,
  year: number,
  inYear: Map<number, number> | undefined
): SeriesPoint {
  const monthsWithData = inYear
    ? ALL_MONTHS.filter(month => inYear.has(month)).length
    : 0;
  const completeness = Math.round((monthsWithData / ALL_MONTHS.length) * 100);
  const base = { period: String(year), monthsWithData, completeness };

  // Only a whole year gets a value. A partial year would look like an annual mean when it is not.
  if (!inYear || monthsWithData === 0) {
    return { ...base, value: null, status: 'missing' };
  }
  if (monthsWithData < ALL_MONTHS.length) {
    return { ...base, value: null, status: 'partial' };
  }
  return {
    ...base,
    value: roundForApi(periodValue(variable, year, inYear, ALL_MONTHS)),
    status: 'ok',
  };
}

function monthPoint(
  variable: ClimateVariable,
  year: number,
  month: number,
  inYear: Map<number, number> | undefined
): SeriesPoint {
  const period = monthKey(year, month);
  if (!inYear || !inYear.has(month)) {
    return {
      period,
      value: null,
      status: 'missing',
      monthsWithData: 0,
      completeness: 0,
    };
  }
  return {
    period,
    value: roundForApi(periodValue(variable, year, inYear, [month])),
    status: 'ok',
    monthsWithData: 1,
    completeness: 100,
  };
}

// The first and last real months inside the requested years. These are what the provenance reports.
function realMonthBounds(
  index: YearMonths,
  from: number,
  to: number
): { periodStart: string | null; periodEnd: string | null } {
  let periodStart: string | null = null;
  let periodEnd: string | null = null;
  for (let year = from; year <= to; year++) {
    const inYear = index.get(year);
    if (!inYear) {
      continue;
    }
    for (const month of ALL_MONTHS) {
      if (inYear.has(month)) {
        const key = monthKey(year, month);
        if (periodStart === null) {
          periodStart = key;
        }
        periodEnd = key;
      }
    }
  }
  return { periodStart, periodEnd };
}

// Pure: stored monthly rows in, the chart-ready series out. No database or clock calls here.
export function buildTimeseries({
  location,
  variable,
  granularity,
  from,
  to,
  months,
  dataset,
  retrieval,
}: TimeseriesInput): ClimateTimeseries {
  const index = indexMonths(months);

  const points: SeriesPoint[] = [];
  for (let year = from; year <= to; year++) {
    const inYear = index.get(year);
    if (granularity === 'year') {
      points.push(yearPoint(variable, year, inYear));
      continue;
    }
    for (const month of ALL_MONTHS) {
      points.push(monthPoint(variable, year, month, inYear));
    }
  }

  // Min and max only look at points that have a value, so gaps never win.
  let min: { period: string; value: number } | null = null;
  let max: { period: string; value: number } | null = null;
  for (const point of points) {
    if (point.value === null) {
      continue;
    }
    if (min === null || point.value < min.value) {
      min = { period: point.period, value: point.value };
    }
    if (max === null || point.value > max.value) {
      max = { period: point.period, value: point.value };
    }
  }

  // The same analysis as /climate/summary, so the baseline is identical in both answers.
  const analysis = analyseVariable(variable, months);
  const baseline =
    analysis.available && analysis.baseline ? analysis.baseline : null;

  return {
    location,
    variable,
    unit: DISPLAY_UNITS[variable],
    granularity,
    from,
    to,
    baseline,
    points,
    stats:
      min && max
        ? {
            min,
            max,
            range: roundForApi(max.value - min.value),
          }
        : null,
    provenance: buildProvenance(
      dataset,
      realMonthBounds(index, from, to),
      retrieval
    ),
  };
}
