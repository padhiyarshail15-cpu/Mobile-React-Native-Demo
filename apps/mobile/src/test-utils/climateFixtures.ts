import type {
  ClimateIndicators,
  ClimateSummary,
  ClimateVariable,
} from '~/features/climate/types';

import indicatorsJson from './fixtures/ahmedabad-indicators.json';
import summaryJson from './fixtures/ahmedabad-summary.json';

// Real responses from the API for Ahmedabad (location id 1), captured on 30 Nov 2026.
// A JSON import is typed by its literal shape, so it is cast to the app's own type once, here.
export const ahmedabadSummary = summaryJson as unknown as ClimateSummary;
export const ahmedabadIndicators =
  indicatorsJson as unknown as ClimateIndicators;

// A copy where one variable has no data, as the API sends it.
export function withUnavailable<T extends ClimateSummary | ClimateIndicators>(
  data: T,
  variable: ClimateVariable,
  reason: 'no_data' | 'baseline_incomplete' = 'no_data'
): T {
  const source = data.variables[variable];
  return {
    ...data,
    variables: {
      ...data.variables,
      [variable]: {
        variable: source.variable,
        available: false,
        reason,
        unit: source.unit,
        firstMonth: null,
        latestMonth: null,
        provenance: null,
      },
    },
  };
}
