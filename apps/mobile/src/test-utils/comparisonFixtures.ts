import type {
  ClimateComparison,
  ComparedLocation,
} from '~/features/comparison/types';

import { ahmedabadIndicators } from './climateFixtures';

const RESOLUTION = '0.5° latitude × 0.625° longitude grid cell';

const provenance = {
  ...ahmedabadIndicators.variables.temperature.provenance!,
  periodStart: '2023-01',
  periodEnd: '2026-10',
};

const ahmedabad: ComparedLocation = {
  id: 1,
  name: 'Ahmedabad',
  level: 'city',
  representativeNote: null,
  lat: 23.02,
  lon: 72.57,
  resolution: RESOLUTION,
};

const mumbai: ComparedLocation = {
  id: 2,
  name: 'Mumbai',
  level: 'city',
  representativeNote: null,
  lat: 19.08,
  lon: 72.88,
  resolution: RESOLUTION,
};

const gujarat: ComparedLocation = {
  id: 19,
  name: 'Gujarat',
  level: 'state',
  representativeNote:
    'Representative point: state capital (Gandhinagar). Not a state-wide average.',
  lat: 23.22,
  lon: 72.65,
  resolution: RESOLUTION,
};

// Hand-written in the API's shape, from real answers (2025 values, 1991–2020 baselines). The
// last year is a gap, as the current year always is.
export const ahmedabadVsMumbai: ClimateComparison = {
  variable: 'temperature',
  unit: '°C',
  baseline: { period: '1991–2020' },
  from: 2023,
  to: 2026,
  overlap: { from: 2023, to: 2025, years: 3 },
  locations: [ahmedabad, mumbai],
  points: [
    { period: '2023', a: 27.090833, b: 27.010833, difference: -0.08 },
    { period: '2024', a: 27.388333, b: 27.2075, difference: -0.180833 },
    { period: '2025', a: 26.731667, b: 26.618333, difference: -0.113334 },
    { period: '2026', a: null, b: null, difference: null },
  ],
  summaries: [
    {
      locationId: 1,
      baseline: 27.653583,
      year: 2025,
      value: 26.731667,
      anomaly: -0.921916,
    },
    {
      locationId: 2,
      baseline: 26.647389,
      year: 2025,
      value: 26.618333,
      anomaly: -0.029056,
    },
  ],
  differences: [],
  takeaway:
    'In 2025, the average temperature was 26.7 °C in Ahmedabad and 26.6 °C in Mumbai, about the same. ' +
    'Compared with the 1991–2020 average for each place, Ahmedabad was 0.9 °C below average and Mumbai was close to average.',
  provenance,
};

// Ahmedabad and Gujarat's capital share one grid cell, so the values are identical.
export const ahmedabadVsGujarat: ClimateComparison = {
  ...ahmedabadVsMumbai,
  locations: [ahmedabad, gujarat],
  points: ahmedabadVsMumbai.points.map(row => ({
    ...row,
    b: row.a,
    difference: row.a === null ? null : 0,
  })),
  summaries: [
    ahmedabadVsMumbai.summaries[0],
    { ...ahmedabadVsMumbai.summaries[0], locationId: 19 },
  ],
  differences: [
    'Gujarat is shown by one representative point, not an average over the whole state.',
    'Ahmedabad is a city and Gujarat is a state, so the two places are not the same kind of area.',
    `Both places have the same value in every year compared. They probably fall in the same grid cell (${RESOLUTION}), so this data cannot tell them apart.`,
  ],
  takeaway:
    'In 2025, the average temperature was 26.7 °C in Ahmedabad and 26.7 °C in the representative point for Gujarat, about the same. ' +
    'Compared with the 1991–2020 average for each place, Ahmedabad was 0.9 °C below average and the representative point for Gujarat was 0.9 °C below average.',
};
