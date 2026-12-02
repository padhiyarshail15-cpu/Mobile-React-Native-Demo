import type { ClimateVariable } from '../../providers/nasa-power/datasets';

import type { ClimateLocation } from './analysis.types';
import type { Provenance } from './indicators.types';

export type Granularity = 'month' | 'year';

// ok: the period has a real value. partial: a year with 1-11 real months (no annual value is given).
// missing: no real value at all for the period (a gap).
export type PointStatus = 'ok' | 'partial' | 'missing';

export interface SeriesPoint {
  // "2025" for a year, "2025-03" for a month.
  period: string;
  // In the variable's display unit. Null for partial and missing periods.
  value: number | null;
  status: PointStatus;
  // Real months in the period: 0-12 for a year, 0 or 1 for a month.
  monthsWithData: number;
  // Share of the period's months that have a real value, 0-100.
  completeness: number;
}

export interface SeriesStat {
  period: string;
  value: number;
}

// One calendar month of the baseline: month 1-12 and its 1991-2020 mean.
export interface MonthBaseline {
  month: number;
  value: number;
}

export interface ClimateTimeseries {
  location: ClimateLocation;
  variable: ClimateVariable;
  // The display unit of every value (precipitation is a total in mm, not mm/day).
  unit: string;
  granularity: Granularity;
  // The years asked for, after defaults are applied.
  from: number;
  to: number;
  // 1991-2020, the same baseline as /climate/summary. Null when the baseline is not complete.
  // monthly has the 12 calendar-month baselines when granularity is month, otherwise null.
  baseline: {
    period: string;
    value: number;
    years: number;
    monthly: MonthBaseline[] | null;
  } | null;
  points: SeriesPoint[];
  // Over the points that have a value. Null when there are none.
  stats: {
    min: SeriesStat;
    max: SeriesStat;
    // max minus min, in the display unit.
    range: number;
  } | null;
  // periodStart and periodEnd are the first and last real months inside from-to.
  provenance: Provenance | null;
}
