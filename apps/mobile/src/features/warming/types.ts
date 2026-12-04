import type { ClimateLocation, Provenance } from '~/features/climate/types';

// Mirrors GET /climate/warming (apps/api/src/modules/climate-analysis/warming.types.ts).

export type WarmingGrid = '250km' | '1200km';

export type WarmingUnavailableReason =
  | 'no_data'
  | 'baseline_incomplete'
  | 'recent_incomplete';

export interface WarmingPeriod {
  label: string;
  startYear: number;
  endYear: number;
  years: number;
}

export interface WarmingSource {
  sourceName: string;
  shortCredit: string;
  dataset: string;
  grid: WarmingGrid;
  sourceUrl: string;
  spatialResolution: string;
  baseline: string;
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
  unit: string;
  method: string | null;
  grid: WarmingGrid | null;
  change: number | null;
  // value is an estimate (recent minus change); null when there is no recent temperature.
  baseline: (WarmingPeriod & { value: number | null; estimated: true }) | null;
  recent: (WarmingPeriod & { value: number | null }) | null;
  provenance: {
    change: WarmingSource | null;
    temperature: Provenance | null;
  };
}
