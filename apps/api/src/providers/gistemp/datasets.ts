import type { DatasetDataType } from '../nasa-power/datasets';

// What we read from NASA GISTEMP v4, and how it must be labelled.
// Every value here comes from docs/climatelens/GISTEMP_SPIKE.md (read on the GISS site or measured in the files).

export type GistempGrid = '250km' | '1200km';

export interface GistempDataset {
  grid: GistempGrid;
  // The gzipped NetCDF file under GISTEMP_BASE_URL.
  file: string;
  name: string;
  variable: 'temperature_anomaly';
  unit: string;
  dataType: DatasetDataType;
  spatialResolution: string;
  coverageStart: string;
  limitations: string[];
}

export const GISTEMP_PROVIDER = 'NASA GISS';

export const GISTEMP_BASE_URL = 'https://data.giss.nasa.gov/pub/gistemp/';

export const GISTEMP_SOURCE_URL = 'https://data.giss.nasa.gov/gistemp/';

// GISTEMP anomalies are measured against this period, by construction.
export const GISTEMP_BASELINE_START_YEAR = 1951;
export const GISTEMP_BASELINE_END_YEAR = 1980;

// We store the anomalies from the baseline onwards; nothing earlier is used.
export const GISTEMP_STORE_FROM_YEAR = GISTEMP_BASELINE_START_YEAR;

export const GISTEMP_LICENCE =
  'NASA data, free to use. GISS asks users to cite the GISTEMP webpage (with the access date) and Lenssen et al. 2024; graphics may be credited "NASA GISS/GISTEMP".';

export const GISTEMP_ATTRIBUTION =
  'GISTEMP Team: GISS Surface Temperature Analysis (GISTEMP), version 4. NASA Goddard Institute for Space Studies. https://data.giss.nasa.gov/gistemp/. Lenssen, N., G.A. Schmidt, M. Hendrickson, P. Jacobs, M. Menne, and R. Ruedy, 2024: A GISTEMPv4 observational uncertainty ensemble. J. Geophys. Res. Atmos., 129, e2023JD040179, doi:10.1029/2023JD040179.';

export const GISTEMP_SHORT_CREDIT = 'NASA GISS/GISTEMP';

const COMMON_LIMITATIONS = [
  'An anomaly: the difference from the 1951–1980 average of the same grid cell, not a temperature.',
  'Each value covers a 2° × 2° grid cell (about 220 km), not a single point.',
  'Built from weather stations (NOAA GHCN v4) that GISS adjusts for urban heat; past values can be revised.',
];

export const GISTEMP_DATASETS: readonly GistempDataset[] = [
  {
    grid: '250km',
    file: 'gistemp250_GHCNv4.nc.gz',
    name: 'GISTEMP v4 surface temperature anomaly (land, 250 km smoothing)',
    variable: 'temperature_anomaly',
    unit: '°C',
    dataType: 'observed',
    spatialResolution: '2° × 2° grid cell, stations within 250 km',
    coverageStart: '1880-01-01',
    limitations: [
      ...COMMON_LIMITATIONS,
      'Land stations only. Cells with too few stations have gaps.',
    ],
  },
  {
    grid: '1200km',
    file: 'gistemp1200_GHCNv4_ERSSTv5.nc.gz',
    name: 'GISTEMP v4 surface temperature anomaly (land and ocean, 1200 km smoothing)',
    variable: 'temperature_anomaly',
    unit: '°C',
    dataType: 'observed',
    spatialResolution: '2° × 2° grid cell, stations within 1200 km',
    coverageStart: '1880-01-01',
    limitations: [
      ...COMMON_LIMITATIONS,
      'Smoothed over 1200 km, and blends sea-surface temperatures (ERSST v5) for coastal cells.',
    ],
  },
];

export function gistempDatasetForName(
  name: string
): GistempDataset | undefined {
  return GISTEMP_DATASETS.find(dataset => dataset.name === name);
}

// The global mean: NASA's Land-Ocean Temperature Index, one CSV for the whole planet.
export const GISTEMP_GLOBAL_URL =
  'https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv';

export const GISTEMP_GLOBAL_DATASET = {
  name: 'GISTEMP v4 global mean surface temperature anomaly (Land-Ocean Temperature Index)',
  variable: 'temperature_anomaly' as const,
  unit: '°C',
  dataType: 'observed' as DatasetDataType,
  spatialResolution: 'Global mean (whole planet, land and ocean)',
  coverageStart: '1880-01-01',
  limitations: [
    'A global average: it says nothing about any single place.',
    'Anomalies against 1850–1900 are estimated from GISTEMP (which starts in 1880) and are more uncertain than anomalies against a modern baseline.',
    'Past values can be revised as GISS updates its analysis.',
  ],
};

// GISS FAQ ("How can I estimate the anomaly with respect to the 'pre-industrial' (1850-1900) period?"):
// shift from 1951-1980 to 1880-1899 using GISTEMP itself, then by this small adjustment from the average of
// other records that reach back to 1850. 1850-1900 was slightly warmer than 1880-1899, so it is subtracted.
// Together this is about +0.19 °C (GISS, as of Jan 2025).
export const PREINDUSTRIAL_ADJUSTMENT_C = 0.038;
export const PREINDUSTRIAL_REFERENCE_START_YEAR = 1880;
export const PREINDUSTRIAL_REFERENCE_END_YEAR = 1899;
export const PREINDUSTRIAL_LABEL = '1850–1900';
export const GISTEMP_FAQ_URL = 'https://data.giss.nasa.gov/gistemp/faq/';
