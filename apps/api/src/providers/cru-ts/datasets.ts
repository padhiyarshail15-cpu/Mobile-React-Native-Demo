// What we read from CRU TS (Climatic Research Unit, University of East Anglia), and how it must be
// labelled. Measured and read facts: docs/climatelens/CRU_TS_SPIKE.md.

export const CRU_PROVIDER = 'CRU TS';
export const CRU_VERSION = '4.10';

const BASE_URL =
  'https://crudata.uea.ac.uk/cru/data/hrg/cru_ts_4.10/cruts.2604091129.v4.10/pre/';

// The decadal files from the start of the 1951–1980 baseline to the last published year.
export const CRU_PERIODS: readonly (readonly [number, number])[] = [
  [1951, 1960],
  [1961, 1970],
  [1971, 1980],
  [1981, 1990],
  [1991, 2000],
  [2001, 2010],
  [2011, 2020],
  [2021, 2025],
];

export const cruFileUrl = (from: number, to: number): string =>
  `${BASE_URL}cru_ts${CRU_VERSION}.${from}.${to}.pre.dat.nc.gz`;

export const CRU_SOURCE_URL = 'https://crudata.uea.ac.uk/cru/data/hrg/';

export const CRU_LICENCE =
  'Open Database License (ODbL) 1.0: https://opendatacommons.org/licenses/odbl/1-0/. Attribution and share-alike.';

export const CRU_ATTRIBUTION =
  'Climatic Research Unit, University of East Anglia. CRU TS v4.10: Harris, I., Osborn, T.J., Jones, P. and Lister, D. (2020), Version 4 of the CRU TS monthly high-resolution gridded multivariate climate dataset, Scientific Data 7, 109, https://doi.org/10.1038/s41597-020-0453-3.';

export const CRU_RAIN_DATASET = {
  name: 'CRU TS monthly precipitation (gridded from rain gauges)',
  variable: 'precipitation' as const,
  unit: 'mm',
  dataType: 'observed' as const,
  spatialResolution: '0.5° × 0.5° grid cell (about 55 km)',
  coverageStart: '1901-01-01',
  limitations: [
    'Interpolated from rain-gauge stations onto a grid; not a measurement at your exact point.',
    'Where there are too few gauges, CRU fills in the long-term average, which understates change.',
    'Land only. A coastal place uses the nearest land cell.',
    'Published about once a year, so the latest year can be missing.',
  ],
};
