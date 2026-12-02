import type { LocationLevel } from '~/features/locations/types';

// Mirrors the API payloads (apps/api/src/modules/climate-analysis). Every number is already
// computed on the server; the app only formats and shows it.

export type ClimateVariable =
  | 'temperature'
  | 'precipitation'
  | 'humidity'
  | 'wind'
  | 'solar';

export const CLIMATE_VARIABLES: readonly ClimateVariable[] = [
  'temperature',
  'precipitation',
  'humidity',
  'wind',
  'solar',
];

export type UnavailableReason = 'no_data' | 'baseline_incomplete';

export interface Provenance {
  sourceName: string;
  sourceUrl: string;
  variable: string;
  sourceUnit: string;
  dataType: string;
  spatialResolution: string;
  periodStart: string | null;
  periodEnd: string | null;
  baseline: string;
  retrievedAt: string | null;
  providerVersion: string | null;
  limitations: string[];
  licence: string;
  attribution: string;
}

export interface CurrentPeriod {
  kind: 'year_to_date' | 'last_complete_year';
  label: string;
  year: number;
  months: number;
  value: number;
  baselineSamePeriod: number;
  anomaly: number;
  fallbackReason?: 'too_few_months';
  partialYear?: number;
}

export interface ExtremeMonth {
  month: number;
  value: number;
}

export interface YearResult {
  year: number;
  value: number;
  anomaly: number;
  highest: ExtremeMonth;
  lowest: ExtremeMonth;
  range: number;
}

export interface Trend {
  perDecade: number;
  fromYear: number;
  toYear: number;
  years: number;
  method: string;
}

export interface VariableSummary {
  variable: ClimateVariable;
  available: boolean;
  reason?: UnavailableReason;
  unit: string;
  firstMonth: string | null;
  latestMonth: string | null;
  baseline?: { period: string; value: number; years: number };
  current?: CurrentPeriod;
  provenance: Provenance | null;
}

// /climate/indicators adds the trend and the last complete year to each variable.
export interface VariableIndicator extends VariableSummary {
  lastCompleteYear?: YearResult;
  trend?: Trend;
}

export interface ClimateLocation {
  id: number;
  name: string;
  level: LocationLevel;
  representativeNote: string | null;
}

interface ClimateBase {
  location: ClimateLocation;
  baseline: { period: string; startYear: number; endYear: number };
  // A sentence about temperature; null when temperature cannot be compared.
  insight: string | null;
}

export interface ClimateSummary extends ClimateBase {
  variables: Record<ClimateVariable, VariableSummary>;
}

export interface ClimateIndicators extends ClimateBase {
  variables: Record<ClimateVariable, VariableIndicator>;
}

// /climate/timeseries. Gaps arrive as points with value null, so the chart can show them.
export type Granularity = 'month' | 'year';

export type PointStatus = 'ok' | 'partial' | 'missing';

export interface SeriesPoint {
  // "2025" for a year, "2025-03" for a month.
  period: string;
  value: number | null;
  status: PointStatus;
  monthsWithData: number;
  completeness: number;
}

export interface SeriesStat {
  period: string;
  value: number;
}

// One calendar month (1-12) of the baseline: its mean over the baseline years.
export interface MonthBaseline {
  month: number;
  value: number;
}

// monthly is only sent for monthly series; yearly series get null.
export interface TimeseriesBaseline {
  period: string;
  value: number;
  years: number;
  monthly: MonthBaseline[] | null;
}

export interface ClimateTimeseries {
  location: ClimateLocation;
  variable: ClimateVariable;
  unit: string;
  granularity: Granularity;
  from: number;
  to: number;
  baseline: TimeseriesBaseline | null;
  points: SeriesPoint[];
  stats: {
    min: SeriesStat;
    max: SeriesStat;
    range: number;
  } | null;
  provenance: Provenance | null;
}

export interface TimeseriesParams {
  locationId: number;
  variable: ClimateVariable;
  granularity: Granularity;
  // Left out, the API uses 1981 and the current year.
  from?: number;
  to?: number;
}
