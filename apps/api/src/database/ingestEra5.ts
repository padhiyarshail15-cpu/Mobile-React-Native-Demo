import { parseArgs } from 'node:util';

import { parseEnv } from '../config/env';
import { createLogger } from '../config/logger';
import { ingestEra5 } from '../modules/climate-data/ingestEra5';
import { createEra5Client } from '../providers/open-meteo-era5/client';

import { createPool } from './pool';

// SWITCHED OFF: the app no longer reads ERA5 (rain is CRU TS, humidity is NASA POWER), so there is no
// yarn script for this. See docs/climatelens/OPEN_METEO_ERA5_SPIKE.md.
// yarn workspace api ingest:era5                        every supported location
// yarn workspace api ingest:era5 --only=Ahmedabad,Pune  just these places
// yarn workspace api ingest:era5 --dry-run              show the plan and its cost, fetch nothing
// yarn workspace api ingest:era5 --max-calls=2000       a smaller call budget for this run
// Rain and humidity from 1951 (the 1951–1980 baseline). The first backfill does not fit in one run
// of the free tier: run it twice a day, about 12 hours apart, until "deferred" is 0. After that, a
// monthly run fetches only the recent months.
async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      only: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      'max-calls': { type: 'string' },
    },
  });

  const maxCalls =
    values['max-calls'] === undefined ? undefined : Number(values['max-calls']);
  if (maxCalls !== undefined && !(Number.isInteger(maxCalls) && maxCalls > 0)) {
    throw new Error('--max-calls must be a positive whole number');
  }

  const env = parseEnv();
  const logger = createLogger(env.LOG_LEVEL);
  const pool = createPool(env.DATABASE_URL, logger);
  const client = createEra5Client({ logger });

  try {
    const summary = await ingestEra5(
      { pool, client, logger },
      {
        only: values.only
          ? values.only
              .split(',')
              .map(name => name.trim())
              .filter(Boolean)
          : [],
        dryRun: values['dry-run'],
        maxCalls,
      }
    );
    const counts = summary.results.reduce<Record<string, number>>(
      (acc, result) => {
        acc[result.status] = (acc[result.status] ?? 0) + 1;
        return acc;
      },
      {}
    );
    logger.info(
      {
        ...counts,
        deferred: summary.deferred,
        failed: summary.failed,
        callsUsed: summary.callsUsed,
      },
      'ERA5 ingestion finished'
    );
    if (summary.failed > 0) {
      process.exitCode = 1;
    }
  } finally {
    await pool.end();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
