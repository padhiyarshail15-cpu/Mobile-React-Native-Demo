import type { ClimateWarming } from '~/features/warming/types';

// Hand-written in the shape of GET /climate/warming for Bengaluru. The change (+0.93 °C on the
// 250 km grid) is the real GISTEMP value measured on 2026-12-03; the temperatures are illustrative.
export const bengaluruWarming: ClimateWarming = {
  location: {
    id: 4,
    name: 'Bengaluru',
    level: 'city',
    representativeNote: null,
  },
  available: true,
  unit: '°C',
  method:
    'Change: GISTEMP yearly anomalies, 2011–2025 average minus 1951–1980 average. 2011–2025 temperature: NASA POWER yearly average over the same years. 1951–1980 temperature: estimated as that temperature minus the change. Complete years only.',
  grid: '250km',
  change: 0.926111,
  baseline: {
    label: '1951–1980',
    startYear: 1951,
    endYear: 1980,
    years: 30,
    value: 23.437222,
    estimated: true,
  },
  recent: {
    label: '2011–2025',
    startYear: 2011,
    endYear: 2025,
    years: 15,
    value: 24.363333,
  },
  provenance: {
    change: {
      sourceName: 'NASA GISS',
      shortCredit: 'NASA GISS/GISTEMP',
      dataset:
        'GISTEMP v4 surface temperature anomaly (land, 250 km smoothing)',
      grid: '250km',
      sourceUrl: 'https://data.giss.nasa.gov/gistemp/',
      spatialResolution: '2° × 2° grid cell, stations within 250 km',
      baseline: '1951–1980',
      periodStart: '1951-01',
      periodEnd: '2026-10',
      retrievedAt: '2026-12-03T10:00:00.000Z',
      providerVersion: 'v4 (2026-11-10)',
      limitations: [],
      licence: 'NASA data, free to use.',
      attribution:
        'GISTEMP Team: GISS Surface Temperature Analysis (GISTEMP), version 4. NASA Goddard Institute for Space Studies.',
    },
    temperature: {
      sourceName: 'NASA POWER',
      sourceUrl:
        'https://power.larc.nasa.gov/docs/services/api/temporal/monthly/',
      variable: 'Temperature at 2 Meters',
      sourceUnit: 'C',
      dataType: 'reanalysis',
      spatialResolution: '0.5° latitude × 0.625° longitude grid cell',
      periodStart: '2011-01',
      periodEnd: '2025-12',
      baseline: '1951–1980',
      retrievedAt: '2026-11-26T09:39:55.328Z',
      providerVersion: 'v2.10.1',
      limitations: [],
      licence: 'No restrictions on use.',
      attribution:
        'NASA Prediction Of Worldwide Energy Resources (POWER) Project.',
    },
  },
};

export function warmingWith(
  overrides: Partial<ClimateWarming>
): ClimateWarming {
  return { ...bengaluruWarming, ...overrides };
}

export const unavailableWarming: ClimateWarming = {
  ...bengaluruWarming,
  available: false,
  reason: 'no_data',
  method: null,
  grid: null,
  change: null,
  baseline: null,
  recent: null,
  provenance: { change: null, temperature: null },
};
