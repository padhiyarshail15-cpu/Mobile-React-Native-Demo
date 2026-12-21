import type {
  ClimateHistory,
  HistorySource,
  HistoryVariable,
  HistoryVariableResult,
} from '../features/climate/types';

import { ahmedabadIndicators } from './climateFixtures';

function source(sourceName: string, dataType: string): HistorySource {
  return {
    sourceName,
    sourceUrl: 'https://example.org',
    dataset: 'Test dataset',
    dataType,
    spatialResolution: 'Test grid cell',
    baseline: '1951–1980',
    periodStart: '1951-01',
    periodEnd: '2025-12',
    retrievedAt: '2026-12-03T10:00:00.000Z',
    providerVersion: null,
    limitations: ['Test limitation'],
    licence: 'Test licence',
    attribution: 'Test attribution',
  };
}

function result(
  variable: HistoryVariable,
  unit: string,
  period: string,
  mean: number,
  highest: number,
  lowest: number,
  provenance: HistorySource,
  baselineValue: number | null = null
): HistoryVariableResult {
  return {
    variable,
    available: true,
    unit,
    baseline: { period, value: baselineValue, years: 30 },
    points: [
      { year: 2022, value: null, anomaly: lowest },
      { year: 2023, value: null, anomaly: mean },
      { year: 2024, value: null, anomaly: highest },
    ],
    summary: {
      years: 10,
      meanAnomaly: mean,
      highest: { year: 2024, anomaly: highest },
      lowest: { year: 2022, anomaly: lowest },
      latest: { year: 2024, anomaly: highest },
    },
    trend: null,
    provenance,
  };
}

export const ahmedabadHistory: ClimateHistory = {
  location: ahmedabadIndicators.location,
  baseline: { period: '1951–1980', startYear: 1951, endYear: 1980 },
  range: { from: 2016, to: 2025 },
  variables: {
    temperature: result(
      'temperature',
      '°C',
      '1951–1980',
      0.6,
      1.1,
      0.2,
      source('NASA GISS', 'observed')
    ),
    precipitation: result(
      'precipitation',
      'mm',
      '1951–1980',
      94,
      310,
      -120,
      source('CRU TS', 'observed'),
      810
    ),
    humidity: result(
      'humidity',
      '%',
      '1991–2020',
      5,
      8.2,
      -1.4,
      source('NASA POWER', 'reanalysis'),
      46.6
    ),
    wind: result(
      'wind',
      'm/s',
      '1991–2020',
      -0.12,
      0.1,
      -0.3,
      source('NASA POWER', 'reanalysis'),
      3.5
    ),
    solar: result(
      'solar',
      'kWh/m²/day',
      '1991–2020',
      -0.21,
      0.05,
      -0.5,
      source('NASA POWER', 'satellite_derived'),
      5.6
    ),
  },
};

export function withoutHistory(
  history: ClimateHistory,
  ...names: HistoryVariable[]
): ClimateHistory {
  const variables = { ...history.variables };
  for (const name of names) {
    variables[name] = {
      ...variables[name],
      available: false,
      reason: 'baseline_incomplete',
      summary: null,
      points: [],
    };
  }
  return { ...history, variables };
}
