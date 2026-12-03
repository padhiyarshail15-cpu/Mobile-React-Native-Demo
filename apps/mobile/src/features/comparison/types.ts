import type { ClimateLocation, Provenance } from '~/features/climate/types';

// Mirrors POST /climate/compare (apps/api/src/modules/climate-analysis/compare.types.ts).
// Every number and sentence is already worked out by the server; the app only shows them.

export const COMPARE_VARIABLES = [
  'temperature',
  'precipitation',
  'humidity',
] as const;

export type CompareVariable = (typeof COMPARE_VARIABLES)[number];

export interface ComparedLocation extends ClimateLocation {
  lat: number;
  lon: number;
  // The size of the grid cell the numbers are averaged over.
  resolution: string;
}

// One year. difference is b minus a. Every value is null when that year has no value.
export interface CompareRow {
  period: string;
  a: number | null;
  b: number | null;
  difference: number | null;
}

export interface PlaceSummary {
  locationId: number;
  baseline: number;
  // The latest year with a value for both places, and this place's value and difference from
  // its own baseline in that year.
  year: number;
  value: number;
  anomaly: number;
}

export interface ClimateComparison {
  variable: CompareVariable;
  unit: string;
  baseline: { period: string };
  from: number;
  to: number;
  overlap: { from: number; to: number; years: number };
  // The same order as the ids that were sent: first is "a", second is "b".
  locations: [ComparedLocation, ComparedLocation];
  points: CompareRow[];
  summaries: [PlaceSummary, PlaceSummary];
  // Things that do not block the comparison but change how to read it.
  differences: string[];
  takeaway: string;
  provenance: Provenance;
}

export interface CompareParams {
  locationIds: [number, number];
  variable: CompareVariable;
  from?: number;
  to?: number;
}
