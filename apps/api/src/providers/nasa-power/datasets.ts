// What we ask NASA POWER for, and how each variable must be labelled.
// Every value here comes from docs/climatelens/NASA_POWER_SPIKE.md (read in NASA's docs or measured live).

export type ClimateVariable =
  | 'temperature'
  | 'precipitation'
  | 'humidity'
  | 'wind'
  | 'solar';

export type DatasetDataType =
  | 'observed'
  | 'reanalysis'
  | 'satellite_derived'
  | 'projection';

export interface NasaPowerVariable {
  variable: ClimateVariable;
  // NASA's parameter name, as sent in the request and as it appears in the response.
  parameter: string;
  // NASA's official long name.
  name: string;
  // Exactly as NASA reports it for community=RE. The normaliser fails if a response differs.
  unit: string;
  dataType: DatasetDataType;
  spatialResolution: string;
  // First day with data (YYYY-MM-DD).
  coverageStart: string;
  limitations: string[];
}

export const NASA_POWER_PROVIDER = 'NASA POWER';

// RE (renewable energy): the community whose units we verified. Units depend on the community.
export const NASA_POWER_COMMUNITY = 'RE';

// Meteorology starts in 1981 (solar in 1984). The end year is never fixed: it is the current year.
export const NASA_POWER_START_YEAR = 1981;

export const NASA_POWER_SOURCE_URL =
  'https://power.larc.nasa.gov/docs/services/api/temporal/monthly/';

export const NASA_POWER_LICENCE =
  'No restrictions on use, access or download; NASA asks users to cite the POWER Project. Listed as CC BY 4.0 in the AWS Open Data registry.';

export const NASA_POWER_ATTRIBUTION =
  'NASA Prediction Of Worldwide Energy Resources (POWER) Project, Monthly and Annual API. Data obtained from NASA Langley Research Center, funded through the NASA Earth Science Division.';

const COMMON_LIMITATIONS = [
  'Each value is an average over a grid cell, not a reading at a point.',
  'Long-term monthly means for climate context, not live weather.',
  'NASA revises recent months, so the latest values can change.',
];

const REANALYSIS_LIMITATION =
  'Reanalysis (MERRA-2 model assimilation), not direct station measurements.';

const METEOROLOGY_RESOLUTION = '0.5° latitude × 0.625° longitude grid cell';

export const NASA_POWER_VARIABLES: readonly NasaPowerVariable[] = [
  {
    variable: 'temperature',
    parameter: 'T2M',
    name: 'Temperature at 2 Meters',
    unit: 'C',
    dataType: 'reanalysis',
    spatialResolution: METEOROLOGY_RESOLUTION,
    coverageStart: '1981-01-01',
    limitations: [REANALYSIS_LIMITATION, ...COMMON_LIMITATIONS],
  },
  {
    variable: 'precipitation',
    parameter: 'PRECTOTCORR',
    name: 'Precipitation Corrected',
    unit: 'mm/day',
    dataType: 'reanalysis',
    spatialResolution: METEOROLOGY_RESOLUTION,
    coverageStart: '1981-01-01',
    limitations: [
      REANALYSIS_LIMITATION,
      'MERRA-2 bias-corrected precipitation, reported as an average per day (mm/day).',
      'Yearly totals are computed by ClimateLens from the monthly values.',
      ...COMMON_LIMITATIONS,
    ],
  },
  {
    variable: 'humidity',
    parameter: 'RH2M',
    name: 'Relative Humidity at 2 Meters',
    unit: '%',
    dataType: 'reanalysis',
    spatialResolution: METEOROLOGY_RESOLUTION,
    coverageStart: '1981-01-01',
    limitations: [REANALYSIS_LIMITATION, ...COMMON_LIMITATIONS],
  },
  {
    variable: 'wind',
    parameter: 'WS10M',
    name: 'Wind Speed at 10 Meters',
    unit: 'm/s',
    dataType: 'reanalysis',
    spatialResolution: METEOROLOGY_RESOLUTION,
    coverageStart: '1981-01-01',
    limitations: [REANALYSIS_LIMITATION, ...COMMON_LIMITATIONS],
  },
  {
    variable: 'solar',
    parameter: 'ALLSKY_SFC_SW_DWN',
    name: 'All Sky Surface Shortwave Downward Irradiance',
    unit: 'kW-hr/m^2/day',
    dataType: 'satellite_derived',
    spatialResolution: '1° × 1° grid cell',
    coverageStart: '1984-01-01',
    limitations: [
      'Derived from satellite observations (GEWEX SRB, then CERES SYN1deg) by radiative-transfer models; not measured on the ground.',
      'Starts in 1984, and the most recent months arrive later than temperature, rain, humidity and wind.',
      ...COMMON_LIMITATIONS,
    ],
  },
];

export const NASA_POWER_PARAMETERS = NASA_POWER_VARIABLES.map(
  variable => variable.parameter
);
