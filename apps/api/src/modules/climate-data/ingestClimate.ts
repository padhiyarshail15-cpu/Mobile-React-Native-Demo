import type { Pool } from 'pg';

import type { Logger } from '../../config/logger';
import type { NasaPowerClient } from '../../providers/nasa-power/client';
import {
  NASA_POWER_VARIABLES,
  type ClimateVariable,
} from '../../providers/nasa-power/datasets';
import {
  NasaPowerError,
  SYSTEMIC_ERROR_KINDS,
} from '../../providers/nasa-power/errors';
import { normaliseMonthly } from '../../providers/nasa-power/normalise';

import {
  listIngestLocations,
  upsertDatasets,
  upsertObservations,
  wasIngestedRecently,
  type IngestLocation,
} from './climate.repository';

export interface IngestOptions {
  // Only these location names (case-insensitive). Empty means every supported location.
  only?: string[];
  // Skip locations ingested within the last resumeWithinHours (continue an interrupted run).
  resume?: boolean;
  resumeWithinHours?: number;
  // Fetch and check everything, but write nothing.
  dryRun?: boolean;
}

export interface LocationResult {
  location: string;
  status: 'ingested' | 'dry-run' | 'skipped' | 'failed';
  observations?: number;
  // Latest month with a real value, per variable (YYYY-MM-DD).
  latest?: Partial<Record<ClimateVariable, string | null>>;
  error?: string;
}

export interface IngestSummary {
  results: LocationResult[];
  failed: number;
  // Set when a systemic problem (unit change, format change, rate limit) stopped the run early.
  abortedReason?: string;
}

export interface IngestDependencies {
  pool: Pool;
  client: NasaPowerClient;
  logger: Pick<Logger, 'info' | 'warn' | 'error'>;
  now?: () => Date;
}

const DEFAULT_RESUME_HOURS = 12;

// Fetches NASA POWER for each location, one at a time, and stores the monthly values.
// Each location is its own transaction: all five variables are saved, or none are.
// Safe to re-run at any time: rows are updated in place, never duplicated.
export async function ingestClimate(
  { pool, client, logger, now = () => new Date() }: IngestDependencies,
  options: IngestOptions = {}
): Promise<IngestSummary> {
  const {
    only = [],
    resume = false,
    resumeWithinHours = DEFAULT_RESUME_HOURS,
    dryRun = false,
  } = options;

  const locations = await listIngestLocations(pool, only);
  if (locations.length === 0) {
    throw new Error(
      only.length > 0
        ? `No supported location matches: ${only.join(', ')}`
        : 'There are no locations to ingest. Run "yarn workspace api seed" first.'
    );
  }

  // Dry runs must not change anything, including the datasets table, so they use no dataset ids.
  const datasetIds = dryRun
    ? new Map<ClimateVariable, number>()
    : await upsertDatasets(pool, NASA_POWER_VARIABLES);

  const results: LocationResult[] = [];
  let abortedReason: string | undefined;

  for (const location of locations) {
    if (
      resume &&
      (await wasIngestedRecently(pool, location.id, resumeWithinHours))
    ) {
      logger.info(
        { location: location.name },
        'Skipped: already ingested recently'
      );
      results.push({ location: location.name, status: 'skipped' });
      continue;
    }

    try {
      const done = await ingestLocation(location, datasetIds, {
        pool,
        client,
        now,
        dryRun,
      });
      results.push(done);
      logger.info(
        {
          location: location.name,
          status: done.status,
          observations: done.observations,
          latest: done.latest,
        },
        'Location processed'
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.error(
        { location: location.name, err: message },
        'Location failed'
      );
      results.push({
        location: location.name,
        status: 'failed',
        error: message,
      });

      if (
        error instanceof NasaPowerError &&
        SYSTEMIC_ERROR_KINDS.has(error.kind)
      ) {
        abortedReason = `${error.kind}: ${message}`;
        logger.warn(
          { reason: abortedReason },
          'Stopping early: this would fail for every location'
        );
        break;
      }
    }
  }

  return {
    results,
    failed: results.filter(result => result.status === 'failed').length,
    abortedReason,
  };
}

async function ingestLocation(
  location: IngestLocation,
  datasetIds: Map<ClimateVariable, number>,
  deps: {
    pool: Pool;
    client: NasaPowerClient;
    now: () => Date;
    dryRun: boolean;
  }
): Promise<LocationResult> {
  const response = await deps.client.fetchMonthly({
    lat: location.lat,
    lon: location.lon,
  });
  const point = normaliseMonthly(response);

  const latest = Object.fromEntries(
    point.series.map(series => [series.variable, series.latestMonth])
  ) as LocationResult['latest'];
  const observations = point.series.reduce(
    (sum, series) => sum + series.observations.length,
    0
  );

  if (deps.dryRun) {
    return { location: location.name, status: 'dry-run', observations, latest };
  }

  const retrievedAt = deps.now();
  const db = await deps.pool.connect();
  try {
    await db.query('BEGIN');
    for (const series of point.series) {
      const datasetId = datasetIds.get(series.variable);
      if (datasetId === undefined) {
        throw new Error(`No dataset id for ${series.variable}`);
      }
      await upsertObservations(db, {
        locationId: location.id,
        datasetId,
        providerVersion: point.providerVersion,
        retrievedAt,
        observations: series.observations,
      });
    }
    await db.query('COMMIT');
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }

  return { location: location.name, status: 'ingested', observations, latest };
}
