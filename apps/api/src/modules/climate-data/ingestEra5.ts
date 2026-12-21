import type { Pool } from 'pg';

import type { Logger } from '../../config/logger';
import type { Era5Client } from '../../providers/open-meteo-era5/client';
import {
  ERA5_ATTRIBUTION,
  ERA5_DATASETS,
  ERA5_LICENCE,
  ERA5_PROVIDER,
  ERA5_SOURCE_URL,
  ERA5_STORE_FROM_YEAR,
} from '../../providers/open-meteo-era5/datasets';
import { Era5Error } from '../../providers/open-meteo-era5/errors';
import { monthlyObservations } from '../../providers/open-meteo-era5/normalise';

import {
  latestEra5Months,
  listIngestLocations,
  upsertDataset,
  upsertObservations,
} from './climate.repository';

export interface Era5IngestOptions {
  // Only these location names (case-insensitive). Empty means every supported location.
  only?: string[];
  // Show what would be fetched and what it would cost. No requests to Open-Meteo, no writes.
  dryRun?: boolean;
  // The most API calls (Open-Meteo's weighted count) one run may use.
  maxCalls?: number;
}

export type Era5Mode = 'backfill' | 'update';

export interface Era5LocationResult {
  location: string;
  // 'skipped' is already up to date. 'deferred' waits for the next run (budget or rate limit).
  status: 'ingested' | 'dry-run' | 'skipped' | 'deferred' | 'failed';
  mode?: Era5Mode;
  estimatedCalls?: number;
  // Per variable: the monthly rows written and the latest real month.
  variables?: Record<string, { observations: number; latest: string | null }>;
  error?: string;
}

export interface Era5IngestSummary {
  results: Era5LocationResult[];
  failed: number;
  deferred: number;
  callsUsed: number;
}

export interface Era5IngestDependencies {
  pool: Pool;
  client: Era5Client;
  logger: Pick<Logger, 'info' | 'warn' | 'error'>;
  now?: () => Date;
}

// The free tier allows 5,000 calls an hour and 10,000 a day; this leaves headroom under the hour.
export const ERA5_DEFAULT_MAX_CALLS = 4500;

// An update re-reads this many months before the latest stored one, because recent values are revised.
const UPDATE_OVERLAP_MONTHS = 2;

const DAY_MS = 24 * 60 * 60 * 1000;

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

const monthStart = (year: number, monthIndex: number) =>
  isoDay(new Date(Date.UTC(year, monthIndex, 1)));

// Open-Meteo counts every 2 weeks of one location as one call (up to 10 variables; we ask for 2).
export function estimateCalls(start: string, end: string): number {
  const days = (Date.parse(end) - Date.parse(start)) / DAY_MS + 1;
  return Math.ceil(days / 14);
}

// Where to start fetching for one place, or null when its last complete month is already stored.
export function fetchStart(
  latest: string | undefined,
  today: Date
): { start: string; mode: Era5Mode } | null {
  if (!latest) {
    return { start: `${ERA5_STORE_FROM_YEAR}-01-01`, mode: 'backfill' };
  }
  const lastComplete = monthStart(
    today.getUTCFullYear(),
    today.getUTCMonth() - 1
  );
  if (latest >= lastComplete) {
    return null;
  }
  const [year, month] = latest.split('-').map(Number);
  return {
    start: monthStart(year, month - 1 - UPDATE_OVERLAP_MONTHS),
    mode: 'update',
  };
}

// Downloads ERA5 daily rain and humidity up to yesterday (the archive lags a few days), turns them
// into monthly values and stores them. A new place is backfilled from the first stored year; a stored
// place only fetches its recent months. A run stops at its call budget or when Open-Meteo answers 429,
// and the next run carries on. Each location is its own transaction, and a re-run never duplicates.
export async function ingestEra5(
  { pool, client, logger, now = () => new Date() }: Era5IngestDependencies,
  options: Era5IngestOptions = {}
): Promise<Era5IngestSummary> {
  const {
    only = [],
    dryRun = false,
    maxCalls = ERA5_DEFAULT_MAX_CALLS,
  } = options;

  const locations = await listIngestLocations(pool, only);
  if (locations.length === 0) {
    throw new Error(
      only.length > 0
        ? `No supported location matches: ${only.join(', ')}`
        : 'There are no locations to ingest. Run "yarn workspace api seed" first.'
    );
  }

  const today = now();
  const yesterday = new Date(
    Date.UTC(
      today.getUTCFullYear(),
      today.getUTCMonth(),
      today.getUTCDate() - 1
    )
  );
  const end = isoDay(yesterday);
  const providerVersion = `ERA5 via Open-Meteo, data to ${end}`;

  const datasetIds = new Map<string, number>();
  if (!dryRun) {
    for (const dataset of ERA5_DATASETS) {
      datasetIds.set(
        dataset.variable,
        await upsertDataset(pool, {
          provider: ERA5_PROVIDER,
          name: dataset.name,
          variable: dataset.variable,
          unit: dataset.unit,
          dataType: 'reanalysis',
          spatialResolution: dataset.spatialResolution,
          coverageStart: dataset.coverageStart,
          sourceUrl: ERA5_SOURCE_URL,
          licence: ERA5_LICENCE,
          attribution: ERA5_ATTRIBUTION,
          limitations: dataset.limitations,
        })
      );
    }
  }

  const latestMonths = await latestEra5Months(pool);
  const results: Era5LocationResult[] = [];
  let callsUsed = 0;
  // Once set, every place that still needs a request waits for the next run.
  let stopped = false;
  for (const location of locations) {
    const plan = fetchStart(latestMonths.get(location.id), today);
    if (!plan) {
      results.push({ location: location.name, status: 'skipped' });
      continue;
    }
    const { start, mode } = plan;
    const estimatedCalls = estimateCalls(start, end);
    const planned = { location: location.name, mode, estimatedCalls };
    // Stop in order rather than skipping ahead, so the backfill finishes places one after another.
    stopped = stopped || callsUsed + estimatedCalls > maxCalls;
    if (stopped) {
      results.push({ ...planned, status: 'deferred' });
      continue;
    }
    callsUsed += estimatedCalls;

    if (dryRun) {
      results.push({ ...planned, status: 'dry-run' });
      logger.info(planned, 'Location planned');
      continue;
    }

    try {
      const daily = await client.fetchDaily(location, start, end);
      const series = ERA5_DATASETS.map(dataset => {
        const values =
          dataset.parameter === 'precipitation_sum'
            ? daily.precipitation_sum
            : daily.relative_humidity_2m_mean;
        return {
          dataset,
          observations: monthlyObservations(dataset, daily.time, values),
        };
      });
      const summary: Era5LocationResult['variables'] = Object.fromEntries(
        series.map(({ dataset, observations }) => [
          dataset.variable,
          {
            observations: observations.length,
            latest:
              observations.length === 0
                ? null
                : observations[observations.length - 1].periodStart,
          },
        ])
      );

      const retrievedAt = now();
      const db = await pool.connect();
      try {
        await db.query('BEGIN');
        for (const { dataset, observations } of series) {
          await upsertObservations(db, {
            locationId: location.id,
            datasetId: datasetIds.get(dataset.variable) as number,
            providerVersion,
            retrievedAt,
            observations,
          });
        }
        await db.query('COMMIT');
      } catch (error) {
        await db.query('ROLLBACK');
        throw error;
      } finally {
        db.release();
      }

      results.push({ ...planned, status: 'ingested', variables: summary });
      logger.info({ ...planned, variables: summary }, 'Location processed');
    } catch (error) {
      if (error instanceof Era5Error && error.status === 429) {
        stopped = true;
        results.push({ ...planned, status: 'deferred' });
        logger.warn(
          { location: location.name },
          'Rate limited by Open-Meteo, re-run later'
        );
        continue;
      }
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
    }
  }

  return {
    results,
    failed: results.filter(result => result.status === 'failed').length,
    deferred: results.filter(result => result.status === 'deferred').length,
    callsUsed,
  };
}
