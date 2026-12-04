import { parseArgs } from 'node:util';

import { parseEnv } from '../config/env';
import { createLogger } from '../config/logger';
import { ingestGistemp } from '../modules/climate-data/ingestGistemp';
import { createGistempClient } from '../providers/gistemp/client';

import { createPool } from './pool';

// yarn workspace api ingest:gistemp                        every supported location
// yarn workspace api ingest:gistemp --only=Ahmedabad,Pune  just these places
// yarn workspace api ingest:gistemp --dry-run              download and check, write nothing
// GISS publishes a new month around the 10th; run it after that, next to the NASA POWER ingest.
async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      only: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
    },
  });

  const env = parseEnv();
  const logger = createLogger(env.LOG_LEVEL);
  const pool = createPool(env.DATABASE_URL, logger);
  const client = createGistempClient({ logger });

  try {
    const summary = await ingestGistemp(
      { pool, client, logger },
      {
        only: values.only
          ? values.only
              .split(',')
              .map(name => name.trim())
              .filter(Boolean)
          : [],
        dryRun: values['dry-run'],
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
      { ...counts, versions: summary.versions, global: summary.global },
      'GISTEMP ingestion finished'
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
