import type { Pool } from 'pg';

import type { Logger } from '../../config/logger';
import type { GistempClient } from '../../providers/gistemp/client';
import {
  GISTEMP_ATTRIBUTION,
  GISTEMP_DATASETS,
  GISTEMP_GLOBAL_DATASET,
  GISTEMP_GLOBAL_URL,
  GISTEMP_LICENCE,
  GISTEMP_PROVIDER,
  GISTEMP_SOURCE_URL,
  type GistempGrid,
} from '../../providers/gistemp/datasets';
import { parseGlobalCsv } from '../../providers/gistemp/global';
import {
  readAnomalyGrid,
  type AnomalyGrid,
} from '../../providers/gistemp/grid';
import { pointSeries } from '../../providers/gistemp/normalise';

import {
  listIngestLocations,
  upsertDataset,
  upsertGlobalAnomalies,
  upsertObservations,
} from './climate.repository';

export interface GistempIngestOptions {
  // Only these location names (case-insensitive). Empty means every supported location.
  only?: string[];
  // Download and check everything, but write nothing.
  dryRun?: boolean;
}

export interface GistempLocationResult {
  location: string;
  status: 'ingested' | 'dry-run' | 'failed';
  // Per grid: the centre of the cell used, the rows written and the latest real month.
  grids?: Partial<
    Record<
      GistempGrid,
      {
        cell: { lat: number; lon: number };
        observations: number;
        latest: string | null;
      }
    >
  >;
  error?: string;
}

export interface GistempIngestSummary {
  results: GistempLocationResult[];
  failed: number;
  // The global mean (one series for the whole planet), written before the locations.
  global: {
    status: 'ingested' | 'dry-run';
    years: number;
    firstYear: number;
    latestYear: number;
    providerVersion: string;
  };
  // Which publication of each file was read (GISS's Last-Modified date).
  versions: Partial<Record<GistempGrid, string>>;
}

export interface GistempIngestDependencies {
  pool: Pool;
  client: GistempClient;
  logger: Pick<Logger, 'info' | 'warn' | 'error'>;
  now?: () => Date;
}

interface LoadedGrid {
  grid: GistempGrid;
  anomalies: AnomalyGrid;
  providerVersion: string;
}

// Stores the global mean, then downloads both gridded GISTEMP files once and stores the monthly anomalies of the grid cell nearest to
// each location. Each location is its own transaction: both grids are saved, or neither is.
// GISS re-homogenises the past every month, so every run rewrites the full series (upsert, never duplicates).
export async function ingestGistemp(
  { pool, client, logger, now = () => new Date() }: GistempIngestDependencies,
  options: GistempIngestOptions = {}
): Promise<GistempIngestSummary> {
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
  const grids: LoadedGrid[] = [];
  const versions: GistempIngestSummary['versions'] = {};
  for (const dataset of GISTEMP_DATASETS) {
    const file = await client.download(dataset.file);
    const providerVersion = `v4 (${file.lastModified ?? 'date unknown'})`;
    grids.push({
      grid: dataset.grid,
      anomalies: readAnomalyGrid(file.data),
      providerVersion,
    });
    versions[dataset.grid] = providerVersion;
    logger.info(
      { file: dataset.file, providerVersion },
      'GISTEMP file downloaded'
    );
  }

  const globalFile = await client.fetchText(GISTEMP_GLOBAL_URL);
  const globalYears = parseGlobalCsv(globalFile.text);
  const globalVersion = `v4 (${globalFile.lastModified ?? 'date unknown'})`;
  const global: GistempIngestSummary['global'] = {
    status: dryRun ? 'dry-run' : 'ingested',
    years: globalYears.length,
    firstYear: globalYears[0].year,
    latestYear: globalYears[globalYears.length - 1].year,
    providerVersion: globalVersion,
  };

  // Dry runs must not change anything, including the datasets table.
  const datasetIds = new Map<GistempGrid, number>();
  if (!dryRun) {
    const globalId = await upsertDataset(pool, {
      provider: GISTEMP_PROVIDER,
      ...GISTEMP_GLOBAL_DATASET,
      sourceUrl: GISTEMP_SOURCE_URL,
      licence: GISTEMP_LICENCE,
      attribution: GISTEMP_ATTRIBUTION,
    });
    await upsertGlobalAnomalies(pool, {
      datasetId: globalId,
      years: globalYears,
      providerVersion: globalVersion,
      retrievedAt: now(),
    });
    logger.info({ global }, 'GISTEMP global mean stored');

    for (const dataset of GISTEMP_DATASETS) {
      datasetIds.set(
        dataset.grid,
        await upsertDataset(pool, {
          provider: GISTEMP_PROVIDER,
          name: dataset.name,
          variable: dataset.variable,
          unit: dataset.unit,
          dataType: dataset.dataType,
          spatialResolution: dataset.spatialResolution,
          coverageStart: dataset.coverageStart,
          sourceUrl: GISTEMP_SOURCE_URL,
          licence: GISTEMP_LICENCE,
          attribution: GISTEMP_ATTRIBUTION,
          limitations: dataset.limitations,
        })
      );
    }
  }

  const results: GistempLocationResult[] = [];
  for (const location of locations) {
    const series = grids.map(loaded => ({
      ...loaded,
      point: pointSeries(loaded.anomalies, location),
    }));
    const summary: GistempLocationResult['grids'] = Object.fromEntries(
      series.map(({ grid, point }) => [
        grid,
        {
          cell: point.cell,
          observations: point.observations.length,
          latest: point.latestMonth,
        },
      ])
    );

    if (dryRun) {
      results.push({
        location: location.name,
        status: 'dry-run',
        grids: summary,
      });
      logger.info(
        { location: location.name, grids: summary },
        'Location checked'
      );
      continue;
    }

    const retrievedAt = now();
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      for (const { grid, point, providerVersion } of series) {
        await upsertObservations(db, {
          locationId: location.id,
          datasetId: datasetIds.get(grid) as number,
          providerVersion,
          retrievedAt,
          observations: point.observations,
        });
      }
      await db.query('COMMIT');
      results.push({
        location: location.name,
        status: 'ingested',
        grids: summary,
      });
      logger.info(
        { location: location.name, grids: summary },
        'Location processed'
      );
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
    versions,
    global,
  };
}
