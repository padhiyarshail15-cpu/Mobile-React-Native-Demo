import type { Queryable } from '../../database/types';
import {
  NASA_POWER_PROVIDER,
  type ClimateVariable,
} from '../../providers/nasa-power/datasets';
import type { LocationLevel } from '../locations/locations.types';

import type { ClimateLocation, MonthValue } from './analysis.types';
import type { DatasetInfo, RetrievalInfo } from './indicators.types';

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
}

// pg returns bigint and numeric columns as strings, so they are converted below.
interface LocationRow {
  id: string;
  name: string;
  level: LocationLevel;
  representative_note: string | null;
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
        `SELECT id, name, level, representative_note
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
  };
}
