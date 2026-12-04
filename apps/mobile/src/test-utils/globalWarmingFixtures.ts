import type { GlobalWarming } from '~/features/globalWarming/types';

// Shaped like GET /climate/global-warming. The values are the real ones from GISTEMP on
// 2026-12-04 (offset 0.1865 °C); the series is shortened to a few years.
export const worldWarming: GlobalWarming = {
  available: true,
  unit: '°C',
  baseline: '1850–1900',
  offset: 0.1865,
  latest: { year: 2025, value: 1.3765 },
  recentMean: {
    label: '2016–2025',
    startYear: 2016,
    endYear: 2025,
    years: 10,
    value: 1.2005,
  },
  thresholds: [1.5, 2],
  series: [
    { year: 1880, value: 0.0065 },
    { year: 1910, value: -0.2535 },
    { year: 1950, value: 0.0065 },
    { year: 2000, value: 0.5865 },
    { year: 2024, value: 1.4665 },
    { year: 2025, value: 1.3765 },
  ],
  method:
    'GISTEMP global yearly anomalies (vs 1951–1980) plus 0.19 °C to compare with 1850–1900.',
  provenance: {
    sourceName: 'NASA GISS',
    shortCredit: 'NASA GISS/GISTEMP',
    dataset:
      'GISTEMP v4 global mean surface temperature anomaly (Land-Ocean Temperature Index)',
    sourceUrl: 'https://data.giss.nasa.gov/gistemp/',
    methodUrl: 'https://data.giss.nasa.gov/gistemp/faq/',
    spatialResolution: 'Global mean (whole planet, land and ocean)',
    periodStart: '1880',
    periodEnd: '2025',
    retrievedAt: '2026-12-04T08:00:00.000Z',
    providerVersion: 'v4 (2026-11-12)',
    limitations: [],
    licence: 'NASA data, free to use.',
    attribution: 'GISTEMP Team: GISS Surface Temperature Analysis (GISTEMP).',
  },
};

export const unavailableWorldWarming: GlobalWarming = {
  ...worldWarming,
  available: false,
  reason: 'no_data',
  offset: null,
  latest: null,
  recentMean: null,
  series: [],
  method: null,
  provenance: null,
};
