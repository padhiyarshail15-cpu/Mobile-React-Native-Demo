// Mirrors GET /climate/global-warming (apps/api/src/modules/climate-analysis/global-warming.types.ts).

export interface GlobalYearValue {
  year: number;
  value: number;
}

export interface GlobalWarmingSource {
  sourceName: string;
  shortCredit: string;
  dataset: string;
  sourceUrl: string;
  methodUrl: string;
  spatialResolution: string;
  periodStart: string;
  periodEnd: string;
  retrievedAt: string | null;
  providerVersion: string | null;
  limitations: string[];
  licence: string;
  attribution: string;
}

export interface GlobalWarming {
  available: boolean;
  reason?: 'no_data' | 'baseline_incomplete';
  unit: string;
  // "1850–1900"
  baseline: string;
  offset: number | null;
  latest: GlobalYearValue | null;
  recentMean: {
    label: string;
    startYear: number;
    endYear: number;
    years: number;
    value: number;
  } | null;
  thresholds: number[];
  // Every complete year since 1880, in °C above 1850–1900.
  series: GlobalYearValue[];
  method: string | null;
  provenance: GlobalWarmingSource | null;
}
