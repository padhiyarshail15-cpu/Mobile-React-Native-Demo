import type {
  ClimateIndicators,
  ClimateSummary,
  ClimateTimeseries,
  ClimateVariable,
} from '~/features/climate/types';

import indicatorsJson from './fixtures/ahmedabad-indicators.json';
import summaryJson from './fixtures/ahmedabad-summary.json';

// Real responses from the API for Ahmedabad (location id 1), captured on 30 Nov 2026.
// A JSON import is typed by its literal shape, so it is cast to the app's own type once, here.
export const ahmedabadSummary = summaryJson as unknown as ClimateSummary;
export const ahmedabadIndicators =
  indicatorsJson as unknown as ClimateIndicators;

// Hand-written, in the API's shape, so a gap (partial and missing years) is always present.
// Not captured from the API.
export const ahmedabadTemperatureSeries: ClimateTimeseries = {
  location: {
    id: 1,
    name: 'Ahmedabad',
    level: 'city',
    representativeNote: null,
  },
  variable: 'temperature',
  unit: '°C',
  granularity: 'year',
  from: 2019,
  to: 2023,
  baseline: { period: '1991–2020', value: 27.65, years: 30, monthly: null },
  points: [
    {
      period: '2019',
      value: 27.9,
      status: 'ok',
      monthsWithData: 12,
      completeness: 100,
    },
    {
      period: '2020',
      value: 28.1,
      status: 'ok',
      monthsWithData: 12,
      completeness: 100,
    },
    {
      period: '2021',
      value: null,
      status: 'partial',
      monthsWithData: 4,
      completeness: 33.3,
    },
    {
      period: '2022',
      value: null,
      status: 'missing',
      monthsWithData: 0,
      completeness: 0,
    },
    {
      period: '2023',
      value: 28.4,
      status: 'ok',
      monthsWithData: 12,
      completeness: 100,
    },
  ],
  stats: {
    min: { period: '2019', value: 27.9 },
    max: { period: '2023', value: 28.4 },
    range: 0.5,
  },
  provenance: {
    ...ahmedabadIndicators.variables.temperature.provenance!,
    periodStart: '2019-01',
    periodEnd: '2023-12',
  },
};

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
