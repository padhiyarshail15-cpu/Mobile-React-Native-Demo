import type { DatasetInfo } from './indicators.types';

export interface GlobalYearValue {
  year: number;
  value: number;
}

export type GistempGlobalDatasetInfo = Omit<DatasetInfo, 'variable'>;

export interface GlobalWarmingSource {
  sourceName: string;
  shortCredit: string;
  dataset: string;
  sourceUrl: string;
  // Where GISS explains the 1850-1900 adjustment.
  methodUrl: string;
  spatialResolution: string;
  // First and last complete year (YYYY).
  periodStart: string;
  periodEnd: string;
  retrievedAt: string | null;
  providerVersion: string | null;
  limitations: string[];
  licence: string;
  attribution: string;
}

// GET /climate/global-warming: the whole world against pre-industrial (1850-1900).
export interface GlobalWarming {
  available: boolean;
  reason?: 'no_data' | 'baseline_incomplete';
  unit: '°C';
  baseline: string;
  // What was added to GISTEMP's 1951-1980 anomalies (about 0.19 °C).
  offset: number | null;
  // The last complete year.
  latest: GlobalYearValue | null;
  // The mean of the last RECENT_MEAN_YEARS complete years.
  recentMean: {
    label: string;
    startYear: number;
    endYear: number;
    years: number;
    value: number;
  } | null;
  // The Paris Agreement limits, in °C above 1850-1900.
  thresholds: number[];
  // Every complete year, against 1850-1900.
  series: GlobalYearValue[];
  method: string | null;
  provenance: GlobalWarmingSource | null;
}
