import { readFileSync } from 'node:fs';
import path from 'node:path';

import type { Pool } from 'pg';

import { createLogger } from '../../config/logger';
import type { GistempClient } from '../../providers/gistemp/client';
import {
  GISTEMP_DATASETS,
  GISTEMP_GLOBAL_DATASET,
  GISTEMP_PROVIDER,
} from '../../providers/gistemp/datasets';
import { GistempError } from '../../providers/gistemp/errors';
import { writeGridFixture } from '../../providers/gistemp/fixtures/writeGridFixture';

import { ingestGistemp } from './ingestGistemp';

const logger = createLogger('silent');
const GLOBAL_CSV = readFileSync(
  path.join(
    __dirname,
    '../../providers/gistemp/fixtures/GLB.Ts+dSST-2026-12-04.csv'
  ),
  'utf8'
);
const RETRIEVED_AT = new Date('2026-12-03T10:00:00Z');

const LOCATIONS = [
  { id: '1', name: 'Bengaluru', lat: '12.97000', lon: '77.59000' },
  { id: '2', name: 'Kochi', lat: '9.93000', lon: '76.27000' },
];

// Two cells (9 N and 13 N, both at 77 E), 1950-1952. 1950 is before the stored range.
// The 250 km file has a gap at 9 N; the 1200 km file does not.
const fileFor = (grid: '250km' | '1200km') =>
  writeGridFixture({
    lat: [9, 13],
    lon: [77],
    startYear: 1950,
    monthCount: 36,
    value: (t, i) => (grid === '250km' && i === 0 ? null : 0.5 + i + t / 100),
  });

function fakePool({ failOnInsert }: { failOnInsert?: number } = {}) {
  const poolQueries: Array<{ sql: string; params: unknown[] }> = [];
  const clientQueries: Array<{ sql: string; params: unknown[] }> = [];
  let datasetId = 200;
  let inserts = 0;

  const pool = {
    query: jest.fn(async (sql: string, params: unknown[] = []) => {
      poolQueries.push({ sql, params });
      if (sql.includes('FROM locations')) {
        const only = params[0] as string[] | undefined;
        return {
          rows: only
            ? LOCATIONS.filter(l => only.includes(l.name.toLowerCase()))
            : LOCATIONS,
        };
      }
      if (sql.includes('INSERT INTO datasets')) {
        datasetId += 1;
        return { rows: [{ id: String(datasetId) }] };
      }
      return { rows: [] };
    }),
    connect: jest.fn(async () => ({
      query: jest.fn(async (sql: string, params: unknown[] = []) => {
        clientQueries.push({ sql, params });
        if (sql.includes('INSERT INTO climate_observations')) {
          inserts += 1;
          if (inserts === failOnInsert) {
            throw new Error('database exploded');
          }
          return { rows: [], rowCount: (params[2] as unknown[]).length };
        }
        return { rows: [], rowCount: 0 };
      }),
      release: jest.fn(),
    })),
  };
  return { pool: pool as unknown as Pool, poolQueries, clientQueries };
}

function fakeClient(
  fail?: Error
): GistempClient & { download: jest.Mock; fetchText: jest.Mock } {
  return {
    download: jest.fn(async (file: string) => {
      if (fail) throw fail;
      const grid = GISTEMP_DATASETS.find(d => d.file === file)!.grid;
      return { data: fileFor(grid), lastModified: '2026-11-10' };
    }),
    fetchText: jest.fn(async () => ({
      text: GLOBAL_CSV,
      lastModified: '2026-11-12',
    })),
  };
}

describe('ingestGistemp', () => {
  it('downloads each file once and writes both grids per location', async () => {
    const { pool, poolQueries, clientQueries } = fakePool();
    const client = fakeClient();

    const summary = await ingestGistemp(
      { pool, client, logger, now: () => RETRIEVED_AT },
      {}
    );

    expect(client.download.mock.calls.map(c => c[0])).toEqual(
      GISTEMP_DATASETS.map(d => d.file)
    );
    expect(summary.failed).toBe(0);
    expect(summary.versions).toEqual({
      '250km': 'v4 (2026-11-10)',
      '1200km': 'v4 (2026-11-10)',
    });

    const datasets = poolQueries.filter(q =>
      q.sql.includes('INSERT INTO datasets')
    );
    expect(datasets.map(q => q.params.slice(0, 3))).toEqual([
      [GISTEMP_PROVIDER, GISTEMP_GLOBAL_DATASET.name, 'temperature_anomaly'],
      ...GISTEMP_DATASETS.map(d => [
        GISTEMP_PROVIDER,
        d.name,
        'temperature_anomaly',
      ]),
    ]);

    const global = poolQueries.find(q =>
      q.sql.includes('INSERT INTO global_temperature_anomalies')
    )!;
    expect(global.params[0]).toBe(201);
    expect((global.params[1] as number[]).slice(0, 2)).toEqual([1880, 1881]);
    expect((global.params[2] as number[])[0]).toBe(-0.18);
    expect(global.params[3]).toBe('v4 (2026-11-12)');
    expect(global.params[4]).toBe(RETRIEVED_AT);
    expect(summary.global).toEqual({
      status: 'ingested',
      years: 146,
      firstYear: 1880,
      latestYear: 2025,
      providerVersion: 'v4 (2026-11-12)',
    });

    const inserts = clientQueries.filter(q =>
      q.sql.includes('INSERT INTO climate_observations')
    );
    // Bengaluru: both grids. Kochi: only 1200 km (its 250 km cell is empty, so nothing is sent).
    expect(inserts).toHaveLength(3);
    const [bengaluru250] = inserts;
    expect(bengaluru250.params[0]).toBe(1);
    expect(bengaluru250.params[1]).toBe(202);
    // 1950 is dropped: storage starts in 1951.
    expect((bengaluru250.params[2] as string[])[0]).toBe('1951-01-01');
    expect(bengaluru250.params[2] as string[]).toHaveLength(24);
    expect((bengaluru250.params[3] as number[])[0]).toBe(1.62);
    expect(bengaluru250.params[4]).toBe('v4 (2026-11-10)');
    expect(bengaluru250.params[5]).toBe(RETRIEVED_AT);

    expect(clientQueries.filter(q => q.sql === 'COMMIT')).toHaveLength(2);
  });

  it('reports the cell used and stores nothing for a cell without data', async () => {
    const { pool, clientQueries } = fakePool();

    const summary = await ingestGistemp(
      { pool, client: fakeClient(), logger },
      { only: ['Kochi'] }
    );

    expect(summary.results).toEqual([
      {
        location: 'Kochi',
        status: 'ingested',
        grids: {
          '250km': { cell: { lat: 9, lon: 77 }, observations: 0, latest: null },
          '1200km': {
            cell: { lat: 9, lon: 77 },
            observations: 24,
            latest: '1952-12-01',
          },
        },
      },
    ]);
    // upsertObservations skips an empty series, so only the 1200 km rows are sent.
    expect(
      clientQueries.filter(q =>
        q.sql.includes('INSERT INTO climate_observations')
      )
    ).toHaveLength(1);
  });

  it('writes nothing on a dry run', async () => {
    const { pool, poolQueries, clientQueries } = fakePool();

    const summary = await ingestGistemp(
      { pool, client: fakeClient(), logger },
      { dryRun: true }
    );

    expect(summary.results.map(r => r.status)).toEqual(['dry-run', 'dry-run']);
    expect(summary.global.status).toBe('dry-run');
    expect(poolQueries.some(q => q.sql.includes('INSERT'))).toBe(false);
    expect(clientQueries).toHaveLength(0);
  });

  it('rolls back one location and carries on with the next', async () => {
    const { pool, clientQueries } = fakePool({ failOnInsert: 2 });

    const summary = await ingestGistemp(
      { pool, client: fakeClient(), logger },
      {}
    );

    expect(summary.failed).toBe(1);
    expect(summary.results[0]).toMatchObject({
      location: 'Bengaluru',
      status: 'failed',
      error: 'database exploded',
    });
    expect(summary.results[1].status).toBe('ingested');
    expect(clientQueries.map(q => q.sql)).toContain('ROLLBACK');
  });

  it('stops before writing anything when a download fails', async () => {
    const { pool, poolQueries } = fakePool();

    await expect(
      ingestGistemp(
        {
          pool,
          client: fakeClient(
            new GistempError('server', 'GISTEMP answered 503')
          ),
          logger,
        },
        {}
      )
    ).rejects.toThrow('GISTEMP answered 503');
    expect(poolQueries.some(q => q.sql.includes('INSERT'))).toBe(false);
  });

  it('stops before writing anything when the global CSV changes shape', async () => {
    const { pool, poolQueries } = fakePool();
    const client = fakeClient();
    client.fetchText.mockResolvedValue({
      text: '<html>Service unavailable</html>',
      lastModified: null,
    });

    await expect(
      ingestGistemp({ pool, client, logger }, {})
    ).rejects.toBeInstanceOf(GistempError);
    expect(poolQueries.some(q => q.sql.includes('INSERT'))).toBe(false);
  });

  it('explains an unknown location name', async () => {
    const { pool } = fakePool();

    await expect(
      ingestGistemp(
        { pool, client: fakeClient(), logger },
        { only: ['Atlantis'] }
      )
    ).rejects.toThrow('No supported location matches: Atlantis');
  });
});
