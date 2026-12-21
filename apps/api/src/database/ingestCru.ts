import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { gunzipSync } from 'node:zlib';

import { parseEnv } from '../config/env';
import { createLogger } from '../config/logger';
import { ingestCru } from '../modules/climate-data/ingestCru';
import { createCruClient, type CruClient } from '../providers/cru-ts/client';

import { createPool } from './pool';

// yarn workspace api ingest:cru                        every supported location
// yarn workspace api ingest:cru --only=Ahmedabad,Pune  just these places
// yarn workspace api ingest:cru --dry-run              download and check, write nothing
// yarn workspace api ingest:cru --from-dir=/path       read files already downloaded, by their CRU names
// Monthly rain from 1951 (the 1951–1980 baseline). CRU publishes about once a year.

// Reads the .nc.gz files from a folder instead of downloading them: useful when CRU's server keeps
// dropping the connection (download with "curl -C -", which resumes).
function localClient(dir: string): CruClient {
  return {
    async download(url) {
      return gunzipSync(await readFile(path.join(dir, path.basename(url))));
    },
  };
}
async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      only: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      'from-dir': { type: 'string' },
    },
  });

  const env = parseEnv();
  const logger = createLogger(env.LOG_LEVEL);
  const pool = createPool(env.DATABASE_URL, logger);
  const client = values['from-dir']
    ? localClient(values['from-dir'])
    : createCruClient({ logger });

  try {
    const summary = await ingestCru(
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
    logger.info(
      { failed: summary.failed, locations: summary.results.length },
      'CRU ingestion finished'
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
