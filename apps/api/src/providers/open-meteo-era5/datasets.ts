// What we read from Open-Meteo's historical archive (ERA5 reanalysis), and how it must be labelled.
// Measured live before writing this file; see docs/climatelens/OPEN_METEO_ERA5_SPIKE.md.

export type Era5Variable = 'precipitation' | 'humidity';

export interface Era5Dataset {
  variable: Era5Variable;
  // Open-Meteo's name for the daily parameter, as sent in the request and returned in the response.
  parameter: 'precipitation_sum' | 'relative_humidity_2m_mean';
  name: string;
  unit: string;
  // How the daily values become one monthly value: rain adds up, humidity averages.
  aggregate: 'sum' | 'mean';
  spatialResolution: string;
  coverageStart: string;
  limitations: string[];
}

export const ERA5_PROVIDER = 'Open-Meteo ERA5';

export const ERA5_ARCHIVE_URL = 'https://archive-api.open-meteo.com/v1/archive';

export const ERA5_SOURCE_URL =
  'https://open-meteo.com/en/docs/historical-weather-api';

// The first year we store. It is the first year of the 1951–1980 baseline.
export const ERA5_STORE_FROM_YEAR = 1951;

export const ERA5_LICENCE =
  'Attribution 4.0 International (CC BY 4.0): https://creativecommons.org/licenses/by/4.0/. The free Open-Meteo API is for non-commercial use.';

export const ERA5_ATTRIBUTION =
  'Weather data by Open-Meteo.com (https://open-meteo.com/), CC BY 4.0. Generated using Copernicus Climate Change Service information. Hersbach, H. et al. (2020): The ERA5 global reanalysis, doi:10.1002/qj.3803. Daily values are aggregated to months and years by ClimateLens.';

const COMMON_LIMITATIONS = [
  'Reanalysis: a model that combines past observations, not a station measurement.',
  'Each value covers a grid cell of about 25 km, not a single point.',
  'The most recent days arrive a few days late, so the latest month is left out until it is complete.',
];

export const ERA5_DATASETS: readonly Era5Dataset[] = [
  {
    variable: 'precipitation',
    parameter: 'precipitation_sum',
    name: 'ERA5 reanalysis precipitation (daily sums, monthly totals)',
    unit: 'mm',
    aggregate: 'sum',
    spatialResolution: '0.25° grid cell (about 25 km)',
    coverageStart: '1940-01-01',
    limitations: [
      ...COMMON_LIMITATIONS,
      'Monthly totals in mm: the sum of the daily totals.',
    ],
  },
  {
    variable: 'humidity',
    parameter: 'relative_humidity_2m_mean',
    name: 'ERA5 reanalysis relative humidity (daily means, monthly means)',
    unit: '%',
    aggregate: 'mean',
    spatialResolution: '0.25° grid cell (about 25 km)',
    coverageStart: '1940-01-01',
    limitations: [
      ...COMMON_LIMITATIONS,
      'Monthly values are the mean of the daily mean relative humidity at 2 m.',
    ],
  },
];
