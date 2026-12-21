import type { Queryable } from '../../database/types';
import { CRU_PROVIDER } from '../../providers/cru-ts/datasets';
import {
  GISTEMP_GLOBAL_DATASET,
  GISTEMP_PROVIDER,
  gistempDatasetForName,
  type GistempGrid,
} from '../../providers/gistemp/datasets';
import {
  NASA_POWER_PROVIDER,
  type ClimateVariable,
} from '../../providers/nasa-power/datasets';
import type { LocationLevel } from '../locations/locations.types';

import type { ClimateLocation, MonthValue } from './analysis.types';
import type { GlobalWarmingInput } from './global-warming';
import type { DatasetInfo, RetrievalInfo } from './indicators.types';
import type { MarkerPlace } from './map-markers.types';
import type { GistempDatasetInfo } from './warming.types';

export interface ClimateAnalysisRepository {
  findLocation(id: number): Promise<ClimateLocation | null>;
  listDatasets(): Promise<DatasetInfo[]>;
  // Every stored month for one place, grouped by variable, oldest first.
  monthlyObservations(
    locationId: number
  ): Promise<Map<ClimateVariable, MonthValue[]>>;
  // The stored months of one variable for one place, for years fromYear to toYear (both included).
  monthlyObservationsForVariable(
    locationId: number,
    variable: ClimateVariable,
    fromYear: number,
    toYear: number
  ): Promise<MonthValue[]>;
  // When each variable was last downloaded for this place, and with which provider version.
  retrievalInfo(
    locationId: number
  ): Promise<Map<ClimateVariable, RetrievalInfo>>;
  // Every supported place with its stored monthly temperatures, for the map markers.
  markerPlaces(): Promise<MarkerPlace[]>;
  // The GISTEMP anomaly datasets, and one place's stored anomalies and download info per grid.
  gistempObservations(locationId: number): Promise<GistempObservations>;
  // GISTEMP's global yearly anomalies (vs 1951-1980), its dataset row and when it was downloaded.
  globalAnomalies(): Promise<GlobalWarmingInput>;
  // CRU TS rain for one place: the dataset row, the monthly totals and the download info.
  cruObservations(locationId: number): Promise<CruObservations>;
}

export interface CruObservations {
  datasets: Map<ClimateVariable, DatasetInfo>;
  months: Map<ClimateVariable, MonthValue[]>;
  retrieval: Map<ClimateVariable, RetrievalInfo>;
}

export interface GistempObservations {
  datasets: GistempDatasetInfo[];
  months: Map<GistempGrid, MonthValue[]>;
  retrieval: Map<GistempGrid, RetrievalInfo>;
}

// pg returns bigint and numeric columns as strings, so they are converted below.
interface LocationRow {
  id: string;
  name: string;
  level: LocationLevel;
  representative_note: string | null;
  lat: string;
  lon: string;
}

interface MarkerRow extends LocationRow {
  year: number;
  month: number;
  value: string | null;
}

interface DatasetRow {
  id: string;
  name: string;
  variable: ClimateVariable;
  unit: string;
  data_type: string;
  spatial_resolution: string;
  source_url: string;
  licence: string;
  attribution: string;
  limitations: string[];
}

interface ObservationRow {
  variable: ClimateVariable;
  year: number;
  month: number;
  value: string | null;
}

interface MonthRow {
  year: number;
  month: number;
  value: string | null;
}

interface RetrievalRow {
  variable: ClimateVariable;
  retrieved_at: Date;
  provider_version: string;
}

export function createClimateAnalysisRepository(
  db: Queryable
): ClimateAnalysisRepository {
  return {
    async findLocation(id) {
      const { rows } = await db.query<LocationRow>(
        `SELECT id, name, level, representative_note, lat, lon
           FROM locations
          WHERE id = $1 AND supported`,
        [id]
      );
      if (rows.length === 0) {
        return null;
      }
      return {
        id: Number(rows[0].id),
        name: rows[0].name,
        level: rows[0].level,
        representativeNote: rows[0].representative_note,
        lat: Number(rows[0].lat),
        lon: Number(rows[0].lon),
      };
    },

    async listDatasets() {
      const { rows } = await db.query<DatasetRow>(
        `SELECT id, name, variable, unit, data_type, spatial_resolution,
                source_url, licence, attribution, limitations
           FROM datasets
          WHERE provider = $1`,
        [NASA_POWER_PROVIDER]
      );
      return rows.map(row => ({
        id: Number(row.id),
        name: row.name,
        variable: row.variable,
        unit: row.unit,
        dataType: row.data_type,
        spatialResolution: row.spatial_resolution,
        sourceUrl: row.source_url,
        licence: row.licence,
        attribution: row.attribution,
        limitations: row.limitations,
      }));
    },

    async monthlyObservations(locationId) {
      // EXTRACT gives plain numbers, so no JavaScript Date (and no time zone) is involved.
      const { rows } = await db.query<ObservationRow>(
        `SELECT d.variable,
                EXTRACT(YEAR FROM o.period_start)::int  AS year,
                EXTRACT(MONTH FROM o.period_start)::int AS month,
                o.value
           FROM climate_observations o
           JOIN datasets d ON d.id = o.dataset_id
          WHERE o.location_id = $1
            AND o.granularity = 'month'
            AND d.provider = $2
          ORDER BY d.variable, o.period_start`,
        [locationId, NASA_POWER_PROVIDER]
      );

      const byVariable = new Map<ClimateVariable, MonthValue[]>();
      for (const row of rows) {
        const months = byVariable.get(row.variable) ?? [];
        months.push({
          year: row.year,
          month: row.month,
          value: row.value === null ? null : Number(row.value),
        });
        byVariable.set(row.variable, months);
      }
      return byVariable;
    },

    async monthlyObservationsForVariable(
      locationId,
      variable,
      fromYear,
      toYear
    ) {
      // make_date(year, 1, 1) and "next year's January" give a half-open range that covers whole years.
      const { rows } = await db.query<MonthRow>(
        `SELECT EXTRACT(YEAR FROM o.period_start)::int  AS year,
                EXTRACT(MONTH FROM o.period_start)::int AS month,
                o.value
           FROM climate_observations o
           JOIN datasets d ON d.id = o.dataset_id
          WHERE o.location_id = $1
            AND o.granularity = 'month'
            AND d.provider = $2
            AND d.variable = $3
            AND o.period_start >= make_date($4::int, 1, 1)
            AND o.period_start <  make_date($5::int + 1, 1, 1)
          ORDER BY o.period_start`,
        [locationId, NASA_POWER_PROVIDER, variable, fromYear, toYear]
      );
      return rows.map(row => ({
        year: row.year,
        month: row.month,
        value: row.value === null ? null : Number(row.value),
      }));
    },

    async retrievalInfo(locationId) {
      const { rows } = await db.query<RetrievalRow>(
        `SELECT d.variable,
                max(o.retrieved_at)     AS retrieved_at,
                max(o.provider_version) AS provider_version
           FROM climate_observations o
           JOIN datasets d ON d.id = o.dataset_id
          WHERE o.location_id = $1 AND d.provider = $2
          GROUP BY d.variable`,
        [locationId, NASA_POWER_PROVIDER]
      );
      return new Map(
        rows.map(row => [
          row.variable,
          {
            retrievedAt: row.retrieved_at,
            providerVersion: row.provider_version,
          },
        ])
      );
    },
    async markerPlaces() {
      // One query for every supported place, instead of one per place. Rows arrive grouped by
      // place and oldest month first, so a place's months are collected in order.
      const { rows } = await db.query<MarkerRow>(
        `SELECT l.id, l.name, l.level, l.representative_note, l.lat, l.lon,
                EXTRACT(YEAR FROM o.period_start)::int  AS year,
                EXTRACT(MONTH FROM o.period_start)::int AS month,
                o.value
           FROM climate_observations o
           JOIN datasets d  ON d.id = o.dataset_id
           JOIN locations l ON l.id = o.location_id
          WHERE l.supported
            AND o.granularity = 'month'
            AND d.provider = $1
            AND d.variable = 'temperature'
          ORDER BY l.id, o.period_start`,
        [NASA_POWER_PROVIDER]
      );

      const places = new Map<number, MarkerPlace>();
      for (const row of rows) {
        const id = Number(row.id);
        let place = places.get(id);
        if (!place) {
          place = {
            location: {
              id,
              name: row.name,
              level: row.level,
              representativeNote: row.representative_note,
              lat: Number(row.lat),
              lon: Number(row.lon),
            },
            months: [],
          };
          places.set(id, place);
        }
        place.months.push({
          year: row.year,
          month: row.month,
          value: row.value === null ? null : Number(row.value),
        });
      }
      return [...places.values()];
    },

    async gistempObservations(locationId) {
      // Rows are matched to a grid by dataset name (see providers/gistemp/datasets.ts); unknown names are ignored.
      const [datasetRows, monthRows, retrievalRows] = await Promise.all([
        db.query<Omit<DatasetRow, 'variable'>>(
          `SELECT id, name, unit, data_type, spatial_resolution,
                  source_url, licence, attribution, limitations
             FROM datasets
            WHERE provider = $1`,
          [GISTEMP_PROVIDER]
        ),
        db.query<MonthRow & { name: string }>(
          `SELECT d.name,
                  EXTRACT(YEAR FROM o.period_start)::int  AS year,
                  EXTRACT(MONTH FROM o.period_start)::int AS month,
                  o.value
             FROM climate_observations o
             JOIN datasets d ON d.id = o.dataset_id
            WHERE o.location_id = $1
              AND o.granularity = 'month'
              AND d.provider = $2
            ORDER BY d.name, o.period_start`,
          [locationId, GISTEMP_PROVIDER]
        ),
        db.query<Omit<RetrievalRow, 'variable'> & { name: string }>(
          `SELECT d.name,
                  max(o.retrieved_at)     AS retrieved_at,
                  max(o.provider_version) AS provider_version
             FROM climate_observations o
             JOIN datasets d ON d.id = o.dataset_id
            WHERE o.location_id = $1 AND d.provider = $2
            GROUP BY d.name`,
          [locationId, GISTEMP_PROVIDER]
        ),
      ]);

      const gridOf = (name: string) => gistempDatasetForName(name)?.grid;

      const datasets: GistempDatasetInfo[] = [];
      for (const row of datasetRows.rows) {
        const grid = gridOf(row.name);
        if (grid) {
          datasets.push({
            id: Number(row.id),
            name: row.name,
            grid,
            unit: row.unit,
            dataType: row.data_type,
            spatialResolution: row.spatial_resolution,
            sourceUrl: row.source_url,
            licence: row.licence,
            attribution: row.attribution,
            limitations: row.limitations,
          });
        }
      }

      const months = new Map<GistempGrid, MonthValue[]>();
      for (const row of monthRows.rows) {
        const grid = gridOf(row.name);
        if (!grid) continue;
        const list = months.get(grid) ?? [];
        list.push({
          year: row.year,
          month: row.month,
          value: row.value === null ? null : Number(row.value),
        });
        months.set(grid, list);
      }

      const retrieval = new Map<GistempGrid, RetrievalInfo>();
      for (const row of retrievalRows.rows) {
        const grid = gridOf(row.name);
        if (grid) {
          retrieval.set(grid, {
            retrievedAt: row.retrieved_at,
            providerVersion: row.provider_version,
          });
        }
      }

      return { datasets, months, retrieval };
    },

    async cruObservations(locationId) {
      const [datasetRows, monthRows, retrievalRows] = await Promise.all([
        db.query<DatasetRow>(
          `SELECT id, name, variable, unit, data_type, spatial_resolution,
                  source_url, licence, attribution, limitations
             FROM datasets
            WHERE provider = $1`,
          [CRU_PROVIDER]
        ),
        db.query<ObservationRow>(
          `SELECT d.variable,
                  EXTRACT(YEAR FROM o.period_start)::int  AS year,
                  EXTRACT(MONTH FROM o.period_start)::int AS month,
                  o.value
             FROM climate_observations o
             JOIN datasets d ON d.id = o.dataset_id
            WHERE o.location_id = $1
              AND o.granularity = 'month'
              AND d.provider = $2
            ORDER BY d.variable, o.period_start`,
          [locationId, CRU_PROVIDER]
        ),
        db.query<RetrievalRow>(
          `SELECT d.variable,
                  max(o.retrieved_at)     AS retrieved_at,
                  max(o.provider_version) AS provider_version
             FROM climate_observations o
             JOIN datasets d ON d.id = o.dataset_id
            WHERE o.location_id = $1 AND d.provider = $2
            GROUP BY d.variable`,
          [locationId, CRU_PROVIDER]
        ),
      ]);

      const datasets = new Map<ClimateVariable, DatasetInfo>();
      for (const row of datasetRows.rows) {
        datasets.set(row.variable, {
          id: Number(row.id),
          name: row.name,
          variable: row.variable,
          unit: row.unit,
          dataType: row.data_type,
          spatialResolution: row.spatial_resolution,
          sourceUrl: row.source_url,
          licence: row.licence,
          attribution: row.attribution,
          limitations: row.limitations,
        });
      }

      const months = new Map<ClimateVariable, MonthValue[]>();
      for (const row of monthRows.rows) {
        const list = months.get(row.variable) ?? [];
        list.push({
          year: row.year,
          month: row.month,
          value: row.value === null ? null : Number(row.value),
        });
        months.set(row.variable, list);
      }

      const retrieval = new Map<ClimateVariable, RetrievalInfo>();
      for (const row of retrievalRows.rows) {
        retrieval.set(row.variable, {
          retrievedAt: row.retrieved_at,
          providerVersion: row.provider_version,
        });
      }

      return { datasets, months, retrieval };
    },

    async globalAnomalies() {
      const params = [GISTEMP_PROVIDER, GISTEMP_GLOBAL_DATASET.name];
      const [datasetRows, yearRows, retrievalRows] = await Promise.all([
        db.query<Omit<DatasetRow, 'variable'>>(
          `SELECT id, name, unit, data_type, spatial_resolution,
                  source_url, licence, attribution, limitations
             FROM datasets
            WHERE provider = $1 AND name = $2`,
          params
        ),
        db.query<{ year: number; value: string }>(
          `SELECT g.year, g.value
             FROM global_temperature_anomalies g
             JOIN datasets d ON d.id = g.dataset_id
            WHERE d.provider = $1 AND d.name = $2
            ORDER BY g.year`,
          params
        ),
        db.query<Omit<RetrievalRow, 'variable'>>(
          `SELECT max(g.retrieved_at)     AS retrieved_at,
                  max(g.provider_version) AS provider_version
             FROM global_temperature_anomalies g
             JOIN datasets d ON d.id = g.dataset_id
            WHERE d.provider = $1 AND d.name = $2`,
          params
        ),
      ]);

      const row = datasetRows.rows[0];
      const fetched = retrievalRows.rows[0];
      return {
        dataset: row
          ? {
              id: Number(row.id),
              name: row.name,
              unit: row.unit,
              dataType: row.data_type,
              spatialResolution: row.spatial_resolution,
              sourceUrl: row.source_url,
              licence: row.licence,
              attribution: row.attribution,
              limitations: row.limitations,
            }
          : null,
        years: yearRows.rows.map(y => ({
          year: Number(y.year),
          value: Number(y.value),
        })),
        // An aggregate always returns one row; it is all nulls when nothing is stored.
        retrieval:
          fetched && fetched.retrieved_at
            ? {
                retrievedAt: fetched.retrieved_at,
                providerVersion: fetched.provider_version,
              }
            : null,
      };
    },
  };
}
