import type { Queryable } from '../../database/types';
import {
  NASA_POWER_ATTRIBUTION,
  NASA_POWER_LICENCE,
  NASA_POWER_PROVIDER,
  NASA_POWER_SOURCE_URL,
  type ClimateVariable,
  type NasaPowerVariable,
} from '../../providers/nasa-power/datasets';
import type { MonthlyObservation } from '../../providers/nasa-power/normalise';
import { ERA5_PROVIDER } from '../../providers/open-meteo-era5/datasets';

export interface IngestLocation {
  id: number;
  name: string;
  lat: number;
  lon: number;
}

// One monthly dataset row, from any provider.
export interface DatasetDefinition {
  provider: string;
  name: string;
  variable: string;
  unit: string;
  dataType: string;
  spatialResolution: string;
  coverageStart: string;
  sourceUrl: string;
  licence: string;
  attribution: string;
  limitations: string[];
}

// Writes one dataset row (idempotent) and returns its id.
// The conflict target is the UNIQUE (provider, name, variable) from 002_create_datasets.sql.
export async function upsertDataset(
  db: Queryable,
  definition: DatasetDefinition
): Promise<number> {
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO datasets
       (provider, name, variable, unit, data_type, spatial_resolution, temporal_resolution,
        coverage_start, coverage_end, source_url, licence, attribution, limitations)
     VALUES ($1, $2, $3, $4, $5, $6, 'monthly', $7, NULL, $8, $9, $10, $11)
     ON CONFLICT (provider, name, variable) DO UPDATE SET
       unit = EXCLUDED.unit,
       data_type = EXCLUDED.data_type,
       spatial_resolution = EXCLUDED.spatial_resolution,
       temporal_resolution = EXCLUDED.temporal_resolution,
       coverage_start = EXCLUDED.coverage_start,
       source_url = EXCLUDED.source_url,
       licence = EXCLUDED.licence,
       attribution = EXCLUDED.attribution,
       limitations = EXCLUDED.limitations
     RETURNING id`,
    [
      definition.provider,
      definition.name,
      definition.variable,
      definition.unit,
      definition.dataType,
      definition.spatialResolution,
      definition.coverageStart,
      definition.sourceUrl,
      definition.licence,
      definition.attribution,
      definition.limitations,
    ]
  );
  return Number(rows[0].id);
}

// Writes the five NASA POWER dataset rows (idempotent) and returns each variable's dataset id.
export async function upsertDatasets(
  db: Queryable,
  variables: readonly NasaPowerVariable[]
): Promise<Map<ClimateVariable, number>> {
  const ids = new Map<ClimateVariable, number>();

  for (const definition of variables) {
    const id = await upsertDataset(db, {
      provider: NASA_POWER_PROVIDER,
      name: definition.name,
      variable: definition.variable,
      unit: definition.unit,
      dataType: definition.dataType,
      spatialResolution: definition.spatialResolution,
      coverageStart: definition.coverageStart,
      sourceUrl: NASA_POWER_SOURCE_URL,
      licence: NASA_POWER_LICENCE,
      attribution: NASA_POWER_ATTRIBUTION,
      limitations: definition.limitations,
    });
    ids.set(definition.variable, id);
  }

  return ids;
}

interface LocationRow {
  id: string;
  name: string;
  lat: string;
  lon: string;
}

export async function listIngestLocations(
  db: Queryable,
  onlyNames: string[] = []
): Promise<IngestLocation[]> {
  const params: unknown[] = [];
  let filter = '';
  if (onlyNames.length > 0) {
    params.push(onlyNames.map(name => name.toLowerCase()));
    filter = 'AND lower(name) = ANY($1::text[])';
  }
  const { rows } = await db.query<LocationRow>(
    `SELECT id, name, lat, lon FROM locations WHERE supported ${filter} ORDER BY id`,
    params
  );
  return rows.map(row => ({
    id: Number(row.id),
    name: row.name,
    lat: Number(row.lat),
    lon: Number(row.lon),
  }));
}

// The newest month with a real ERA5 value for each location, as 'YYYY-MM-01'. A location that is
// missing from the map has nothing stored yet.
export async function latestEra5Months(
  db: Queryable
): Promise<Map<number, string>> {
  const { rows } = await db.query<{ location_id: string; latest: string }>(
    `SELECT o.location_id, to_char(max(o.period_start), 'YYYY-MM-DD') AS latest
       FROM climate_observations o
       JOIN datasets d ON d.id = o.dataset_id
      WHERE d.provider = $1 AND o.value IS NOT NULL
      GROUP BY o.location_id`,
    [ERA5_PROVIDER]
  );
  return new Map(rows.map(row => [Number(row.location_id), row.latest]));
}

// True when this location was ingested within the last `hours` hours (used by --resume).
export async function wasIngestedRecently(
  db: Queryable,
  locationId: number,
  hours: number
): Promise<boolean> {
  const { rows } = await db.query<{ recent: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM climate_observations
       WHERE location_id = $1 AND retrieved_at > now() - make_interval(hours => $2::int)
     ) AS recent`,
    [locationId, hours]
  );
  return rows[0].recent;
}

export interface UpsertObservationsInput {
  locationId: number;
  datasetId: number;
  providerVersion: string;
  retrievedAt: Date;
  observations: MonthlyObservation[];
}

// One statement per series: the months travel as two arrays and unnest() turns them back into rows.
// A re-run updates rows that already exist (NASA revises recent months) and adds new ones.
// A null value is stored with quality_flag 'provider_fill'; the table's CHECK keeps the two in step.
export async function upsertObservations(
  db: Queryable,
  input: UpsertObservationsInput
): Promise<number> {
  if (input.observations.length === 0) {
    return 0;
  }
  const { rowCount } = await db.query(
    `INSERT INTO climate_observations
       (location_id, dataset_id, period_start, granularity, value, quality_flag, provider_version, retrieved_at)
     SELECT $1, $2, m.period_start, 'month', m.value,
            CASE WHEN m.value IS NULL THEN 'provider_fill' ELSE 'ok' END, $5, $6
     FROM unnest($3::date[], $4::numeric[]) AS m(period_start, value)
     ON CONFLICT (location_id, dataset_id, period_start, granularity) DO UPDATE SET
       value = EXCLUDED.value,
       quality_flag = EXCLUDED.quality_flag,
       provider_version = EXCLUDED.provider_version,
       retrieved_at = EXCLUDED.retrieved_at`,
    [
      input.locationId,
      input.datasetId,
      input.observations.map(o => o.periodStart),
      input.observations.map(o => o.value),
      input.providerVersion,
      input.retrievedAt,
    ]
  );
  return rowCount ?? 0;
}

export interface UpsertGlobalAnomaliesInput {
  datasetId: number;
  years: Array<{ year: number; value: number }>;
  providerVersion: string;
  retrievedAt: Date;
}

// One statement for the whole global series. GISS revises past years, so existing rows are updated.
export async function upsertGlobalAnomalies(
  db: Queryable,
  input: UpsertGlobalAnomaliesInput
): Promise<number> {
  if (input.years.length === 0) {
    return 0;
  }
  const { rowCount } = await db.query(
    `INSERT INTO global_temperature_anomalies
       (dataset_id, year, value, provider_version, retrieved_at)
     SELECT $1, y.year, y.value, $4, $5
     FROM unnest($2::int[], $3::numeric[]) AS y(year, value)
     ON CONFLICT (dataset_id, year) DO UPDATE SET
       value = EXCLUDED.value,
       provider_version = EXCLUDED.provider_version,
       retrieved_at = EXCLUDED.retrieved_at`,
    [
      input.datasetId,
      input.years.map(y => y.year),
      input.years.map(y => y.value),
      input.providerVersion,
      input.retrievedAt,
    ]
  );
  return rowCount ?? 0;
}
