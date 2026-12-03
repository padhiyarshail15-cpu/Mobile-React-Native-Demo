import type { ClimateLocation } from './analysis.types';
import type { Provenance } from './indicators.types';

// Only these three are compared; wind and solar are left out of the MVP comparison.
export const COMPARE_VARIABLES = [
  'temperature',
  'precipitation',
  'humidity',
] as const;

export type CompareVariable = (typeof COMPARE_VARIABLES)[number];

export interface ComparedLocation extends ClimateLocation {
  // The size of the grid cell the numbers are averaged over, e.g. "0.5° latitude × 0.625° longitude grid cell".
  resolution: string;
}

// One year. difference is b minus a, and every value is null when that year has no value.
export interface CompareRow {
  period: string;
  a: number | null;
  b: number | null;
  difference: number | null;
}

export interface PlaceSummary {
  locationId: number;
  // The 1991-2020 yearly value for this place.
  baseline: number;
  // The latest year that has a value for both places, and this place's value and difference
  // from its own baseline in that year.
  year: number;
  value: number;
  anomaly: number;
}

export interface ClimateComparison {
  variable: CompareVariable;
  unit: string;
  baseline: { period: string };
  // The years asked for, after defaults are applied.
  from: number;
  to: number;
  // The first and last year with a value for both places, and how many such years there are.
  overlap: { from: number; to: number; years: number };
  locations: [ComparedLocation, ComparedLocation];
  // One row per year from to `to`, so gaps stay visible.
  points: CompareRow[];
  summaries: [PlaceSummary, PlaceSummary];
  // Things that do not block the comparison but change how to read it.
  differences: string[];
  // A fixed template filled with computed numbers. It says what the data shows, and never why.
  takeaway: string;
  // The two places are checked to use the same dataset, so one provenance covers both.
  provenance: Provenance;
}

export type CompareResult =
  | { ok: true; comparison: ClimateComparison }
  | { ok: false; reasons: string[] };
