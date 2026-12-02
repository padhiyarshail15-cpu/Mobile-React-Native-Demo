import type { ClimateVariable } from '../../providers/nasa-power/datasets';
import type { LocationLevel } from '../locations/locations.types';

// One month of one variable. null = the provider has no value for that month.
export interface MonthValue {
  year: number;
  month: number;
  value: number | null;
}

export type UnavailableReason =
  | 'no_data' // nothing stored for this place and variable
  | 'baseline_incomplete'; // not every year of 1991-2020 has 12 real months

export interface ExtremeMonth {
  month: number;
  value: number;
}

export interface YearResult {
  year: number;
  // Mean of the 12 months; for precipitation the total in mm.
  value: number;
  // value minus the 1991-2020 baseline.
  anomaly: number;
  // The months with the highest and lowest value, in the same unit as `value`
  // (for precipitation: millimetres that fell in that month).
  highest: ExtremeMonth;
  lowest: ExtremeMonth;
  // highest minus lowest.
  range: number;
}

export interface CurrentPeriod {
  // year_to_date: the real months of the unfinished year against the SAME months of the baseline.
  // last_complete_year: the latest year with 12 real months against the baseline.
  kind: 'year_to_date' | 'last_complete_year';
  // Human label such as "Jan-Oct 2026" or "2025".
  label: string;
  year: number;
  months: number;
  value: number;
  baselineSamePeriod: number;
  anomaly: number;
  // Set when an unfinished year exists but has too few months to compare yet.
  fallbackReason?: 'too_few_months';
  partialYear?: number;
}

export interface Trend {
  // Change per ten years from a straight-line fit through the annual values.
  perDecade: number;
  fromYear: number;
  toYear: number;
  years: number;
  method: string;
}

export interface VariableAnalysis {
  variable: ClimateVariable;
  available: boolean;
  reason?: UnavailableReason;
  // The unit of every number below (precipitation is a total in mm, not mm/day).
  unit: string;
  // First and last month with a REAL value (YYYY-MM), or null.
  firstMonth: string | null;
  latestMonth: string | null;
  baseline?: { period: string; value: number; years: number };
  current?: CurrentPeriod;
  lastCompleteYear?: YearResult;
  trend?: Trend;
}

export interface ClimateLocation {
  id: number;
  name: string;
  level: LocationLevel;
  representativeNote: string | null;
  // The point the climate numbers are for, in degrees.
  lat: number;
  lon: number;
}
