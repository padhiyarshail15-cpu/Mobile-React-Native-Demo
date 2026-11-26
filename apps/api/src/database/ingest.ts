import { parseArgs } from 'node:util';

import { parseEnv } from '../config/env';
import { createLogger } from '../config/logger';
import { ingestClimate } from '../modules/climate-data/ingestClimate';
import { createNasaPowerClient } from '../providers/nasa-power/client';

import { createPool } from './pool';

// yarn workspace api ingest                      every supported location
// yarn workspace api ingest --only=Ahmedabad,Pune  just these places
// yarn workspace api ingest --dry-run             fetch and check, write nothing
// yarn workspace api ingest --resume              skip places ingested in the last 12 hours
async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      only: { type: 'string' },
      resume: { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
    },
  });

  const env = parseEnv();
  const logger = createLogger(env.LOG_LEVEL);
  const pool = createPool(env.DATABASE_URL, logger);
  const client = createNasaPowerClient({ logger });

  try {
    const summary = await ingestClimate(
      { pool, client, logger },
      {
        only: values.only
          ? values.only
              .split(',')
              .map(name => name.trim())
              .filter(Boolean)
          : [],
        resume: values.resume,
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
      { ...counts, abortedReason: summary.abortedReason },
      'Ingestion finished'
    );

    if (summary.failed > 0 || summary.abortedReason) {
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
