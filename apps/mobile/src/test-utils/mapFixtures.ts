import type { MapMarkers } from '~/features/map/types';

const RESOLUTION = '0.5° latitude × 0.625° longitude grid cell';

// Hand-written in the API's shape, from real answers (2025 values against each place's own
// 1991–2020 mean). Ahmedabad and Gujarat's capital share a grid cell, as do London and the United
// Kingdom, so their numbers are identical.
export const mapMarkersFixture: MapMarkers = {
  variable: 'temperature',
  unit: '°C',
  baseline: { period: '1991–2020' },
  resolution: RESOLUTION,
  markers: [
    {
      id: 1,
      name: 'Ahmedabad',
      level: 'city',
      lat: 23.02,
      lon: 72.57,
      year: 2025,
      value: 26.731667,
      anomaly: -0.921917,
      representativeNote: null,
    },
    {
      id: 19,
      name: 'Gujarat',
      level: 'state',
      lat: 23.22,
      lon: 72.65,
      year: 2025,
      value: 26.731667,
      anomaly: -0.921917,
      representativeNote:
        'Representative point: state capital (Gandhinagar). Not a state-wide average.',
    },
    {
      id: 7,
      name: 'Hyderabad',
      level: 'city',
      lat: 17.38,
      lon: 78.48,
      year: 2025,
      value: 27.6,
      anomaly: 0.02,
      representativeNote: null,
    },
    {
      id: 29,
      name: 'London',
      level: 'city',
      lat: 51.51,
      lon: -0.13,
      year: 2025,
      value: 11.4,
      anomaly: 1.139056,
      representativeNote: null,
    },
    {
      id: 40,
      name: 'United Kingdom',
      level: 'country',
      lat: 51.5,
      lon: -0.12,
      year: 2025,
      value: 11.4,
      anomaly: 1.139056,
      representativeNote:
        'Representative point: capital (London). Not a country-wide average.',
    },
    {
      id: 34,
      name: 'São Paulo',
      level: 'city',
      lat: -23.55,
      lon: -46.63,
      year: 2025,
      value: 21.9,
      anomaly: 1.171944,
      representativeNote: null,
    },
  ],
};
