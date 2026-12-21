import type { GistempGrid } from '../../providers/gistemp/datasets';

import type { ClimateLocation } from './analysis.types';
import type { DatasetInfo, Provenance } from './indicators.types';

export type WarmingUnavailableReason =
  | 'no_data' // no GISTEMP anomalies stored for this place
  | 'baseline_incomplete' // fewer than MIN_BASELINE_YEARS complete years in 1951-1980, in both grids
  | 'recent_incomplete'; // fewer than MIN_RECENT_YEARS complete years in the last 10, in both grids

export interface WarmingPeriod {
  // "1951–1980", "2016–2025".
  label: string;
  startYear: number;
  endYear: number;
  // Complete years actually averaged (can be fewer than endYear - startYear + 1).
  years: number;
}

export interface WarmingSource {
  sourceName: string;
  shortCredit: string;
  dataset: string;
  grid: GistempGrid;
  sourceUrl: string;
  spatialResolution: string;
  // The anomalies are measured against this period.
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

export interface ClimateWarming {
  location: ClimateLocation;
  available: boolean;
  reason?: WarmingUnavailableReason;
  unit: '°C';
  // How the numbers below were made, in one sentence.
  method: string | null;
  grid: GistempGrid | null;
  // GISTEMP: mean yearly anomaly of the recent years minus that of the baseline years.
  change: number | null;
  // value = recent.value - change: an estimate, not a measurement (NASA POWER starts in 1981).
  // null when there is no NASA POWER temperature for the recent years.
  baseline: (WarmingPeriod & { value: number | null; estimated: true }) | null;
  // value = NASA POWER mean temperature over the same recent years; null when unavailable.
  recent: (WarmingPeriod & { value: number | null }) | null;
  provenance: {
    change: WarmingSource | null;
    temperature: Provenance | null;
  };
}

export type GistempDatasetInfo = Omit<DatasetInfo, 'variable'> & {
  grid: GistempGrid;
};
