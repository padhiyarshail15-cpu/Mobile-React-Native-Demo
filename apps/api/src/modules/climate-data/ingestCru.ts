import type { Pool } from 'pg';

import type { Logger } from '../../config/logger';
import type { CruClient } from '../../providers/cru-ts/client';
import {
  CRU_ATTRIBUTION,
  CRU_LICENCE,
  CRU_PERIODS,
  CRU_PROVIDER,
  CRU_RAIN_DATASET,
  CRU_SOURCE_URL,
  CRU_VERSION,
  cruFileUrl,
} from '../../providers/cru-ts/datasets';
import {
  readRainGrid,
  type RainCell,
  type RainMonth,
} from '../../providers/cru-ts/grid';

import {
  listIngestLocations,
  upsertDataset,
  upsertObservations,
} from './climate.repository';

export interface CruIngestOptions {
  // Only these location names (case-insensitive). Empty means every supported location.
  only?: string[];
  // Download and check everything, but write nothing.
  dryRun?: boolean;
}

export interface CruLocationResult {
  location: string;
  status: 'ingested' | 'dry-run' | 'failed';
  // The centre of the grid cell used.
  cell?: { lat: number; lon: number };
  observations?: number;
  latest?: string | null;
  // Baseline months (1951–1980) with no rain gauge behind them: how much to trust the baseline.
  baselineMonthsWithoutGauges?: number;
  error?: string;
}

export interface CruIngestSummary {
  results: CruLocationResult[];
  failed: number;
}

export interface CruIngestDependencies {
  pool: Pool;
  client: CruClient;
  logger: Pick<Logger, 'info' | 'warn' | 'error'>;
  now?: () => Date;
}

const periodStart = (month: RainMonth) =>
  `${month.year}-${String(month.month).padStart(2, '0')}-01`;

// Downloads the decadal CRU TS rain files once, one at a time, and stores the monthly totals of the
// grid cell nearest to each location. Each location is its own transaction. CRU revises the past in
// every version, so a run rewrites the whole series (upsert, never duplicates).
export async function ingestCru(
  { pool, client, logger, now = () => new Date() }: CruIngestDependencies,
  options: CruIngestOptions = {}
): Promise<CruIngestSummary> {
  const { only = [], dryRun = false } = options;

  const locations = await listIngestLocations(pool, only);
  if (locations.length === 0) {
    throw new Error(
      only.length > 0
        ? `No supported location matches: ${only.join(', ')}`
        : 'There are no locations to ingest. Run "yarn workspace api seed" first.'
    );
  }

  // A download or format problem would fail for every location, so it stops the run here.
  const series = new Map<number, { cell: RainCell; months: RainMonth[] }>();
  const withoutCell = new Set<number>();
  for (const [from, to] of CRU_PERIODS) {
    const grid = readRainGrid(await client.download(cruFileUrl(from, to)));
    for (const location of locations) {
      const cell = grid.nearestCell(location.lat, location.lon);
      if (!cell) {
        withoutCell.add(location.id);
        continue;
      }
      const entry = series.get(location.id) ?? { cell, months: [] };
      entry.months.push(...grid.series(cell));
      series.set(location.id, entry);
    }
    logger.info({ from, to }, 'CRU file read');
  }

  // Dry runs must not change anything, including the datasets table.
  const datasetId = dryRun
    ? null
    : await upsertDataset(pool, {
        provider: CRU_PROVIDER,
        ...CRU_RAIN_DATASET,
        sourceUrl: CRU_SOURCE_URL,
        licence: CRU_LICENCE,
        attribution: CRU_ATTRIBUTION,
      });

  const results: CruLocationResult[] = [];
  for (const location of locations) {
    const found = series.get(location.id);
    if (!found || withoutCell.has(location.id)) {
      const error = 'No CRU land cell with data near this place';
      logger.error({ location: location.name, err: error }, 'Location failed');
      results.push({ location: location.name, status: 'failed', error });
      continue;
    }

    const observations = found.months.map(month => ({
      periodStart: periodStart(month),
      value: month.value,
    }));
    const report = {
      location: location.name,
      cell: { lat: found.cell.lat, lon: found.cell.lon },
      observations: observations.length,
      latest: observations[observations.length - 1]?.periodStart ?? null,
      baselineMonthsWithoutGauges: found.months.filter(
        month => month.year <= 1980 && month.stations === 0
      ).length,
    };

    if (datasetId === null) {
      results.push({ ...report, status: 'dry-run' });
      logger.info(report, 'Location checked');
      continue;
    }

    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      await upsertObservations(db, {
        locationId: location.id,
        datasetId,
        providerVersion: `v${CRU_VERSION}`,
        retrievedAt: now(),
        observations,
      });
      await db.query('COMMIT');
      results.push({ ...report, status: 'ingested' });
      logger.info(report, 'Location processed');
    } catch (error) {
      await db.query('ROLLBACK');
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
    } finally {
      db.release();
    }
  }

  return {
    results,
    failed: results.filter(result => result.status === 'failed').length,
  };
}
