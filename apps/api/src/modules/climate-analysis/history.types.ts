import type { ClimateVariable } from '../../providers/nasa-power/datasets';

import type { ClimateLocation } from './analysis.types';

// Temperature (GISTEMP) and rain (CRU TS) are compared with 1951–1980. Humidity, wind and solar
// (NASA POWER) are compared with 1991–2020, because nothing reliable goes back further.
export type HistoryVariable = ClimateVariable;

// The ones that come from NASA POWER.
export type PowerHistoryVariable = Extract<
  ClimateVariable,
  'humidity' | 'wind' | 'solar'
>;

export type HistoryUnavailableReason = 'no_data' | 'baseline_incomplete';

export interface HistorySource {
  sourceName: string;
  sourceUrl: string;
  dataset: string;
  dataType: string;
  spatialResolution: string;
  // The period the anomalies are measured against.
  baseline: string;
  // First and last month with a real value (YYYY-MM).
  periodStart: string | null;
  periodEnd: string | null;
  retrievedAt: string | null;
  providerVersion: string | null;
  limitations: string[];
  licence: string;
  attribution: string;
}

export interface HistoryPoint {
  year: number;
  // The yearly value. Null for temperature, which GISTEMP gives only as an anomaly.
  value: number | null;
  // Difference from the variable's baseline average. Null when the year is not complete.
  anomaly: number | null;
}

export interface HistoryExtreme {
  year: number;
  anomaly: number;
}

export interface HistorySummary {
  // Years with a value in the requested range.
  years: number;
  // Mean anomaly over those years: "the last 10 years average +1.1 °C vs 1951–1980".
  meanAnomaly: number;
  highest: HistoryExtreme;
  lowest: HistoryExtreme;
  latest: HistoryExtreme;
}

export interface HistoryTrend {
  // Least-squares slope, per decade, over every complete year of the record up to the end of the range.
  perDecade: number;
  fromYear: number;
  toYear: number;
  years: number;
  method: string;
}

export interface HistoryVariableResult {
  variable: HistoryVariable;
  available: boolean;
  reason?: HistoryUnavailableReason;
  unit: string;
  baseline: { period: string; value: number | null; years: number } | null;
  points: HistoryPoint[];
  summary: HistorySummary | null;
  trend: HistoryTrend | null;
  provenance: HistorySource | null;
}

export interface ClimateHistory {
  location: ClimateLocation;
  baseline: { period: string; startYear: number; endYear: number };
  range: { from: number; to: number };
  variables: Record<HistoryVariable, HistoryVariableResult>;
}
