import type { ClimateVariable } from '../../providers/nasa-power/datasets';

import type { ClimateLocation, VariableAnalysis } from './analysis.types';

// Where a number came from, so the app can show it next to the number.
export interface Provenance {
  sourceName: string;
  sourceUrl: string;
  // The dataset's own name for the variable, e.g. "Temperature at 2 Meters".
  variable: string;
  sourceUnit: string;
  dataType: string;
  spatialResolution: string;
  // First and last month with a real value (YYYY-MM).
  periodStart: string | null;
  periodEnd: string | null;
  baseline: string;
  // When we last downloaded these numbers, and which provider version produced them.
  retrievedAt: string | null;
  providerVersion: string | null;
  limitations: string[];
  licence: string;
  attribution: string;
}

export type VariableIndicator = VariableAnalysis & {
  provenance: Provenance | null;
};

export interface ClimateIndicators {
  location: ClimateLocation;
  baseline: { period: string; startYear: number; endYear: number };
  variables: Record<ClimateVariable, VariableIndicator>;
  // A sentence about temperature; null when temperature cannot be compared.
  insight: string | null;
}

// The lighter Home-screen answer: headline and baseline, without the trend or the yearly extremes.
export type SummaryIndicator = Omit<
  VariableIndicator,
  'trend' | 'lastCompleteYear'
>;

export interface ClimateSummary extends Omit<ClimateIndicators, 'variables'> {
  variables: Record<ClimateVariable, SummaryIndicator>;
}

export interface DatasetInfo {
  id: number;
  name: string;
  variable: ClimateVariable;
  unit: string;
  dataType: string;
  spatialResolution: string;
  sourceUrl: string;
  licence: string;
  attribution: string;
  limitations: string[];
}

export interface RetrievalInfo {
  retrievedAt: Date;
  providerVersion: string;
}
