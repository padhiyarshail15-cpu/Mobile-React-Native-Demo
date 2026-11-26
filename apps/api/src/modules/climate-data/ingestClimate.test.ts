import { readFileSync } from 'node:fs';
import path from 'node:path';

import type { Pool } from 'pg';

import { createLogger } from '../../config/logger';
import type { NasaPowerClient } from '../../providers/nasa-power/client';
import { NasaPowerError } from '../../providers/nasa-power/errors';
import {
  powerMonthlyResponseSchema,
  type PowerMonthlyResponse,
} from '../../providers/nasa-power/schema';

import { ingestClimate } from './ingestClimate';

const response: PowerMonthlyResponse = powerMonthlyResponseSchema.parse(
  JSON.parse(
    readFileSync(
      path.join(
        __dirname,
        '../../providers/nasa-power/fixtures/monthly-ahmedabad-1981-2025.json'
      ),
      'utf8'
    )
  )
);

const logger = createLogger('silent');
const RETRIEVED_AT = new Date('2026-11-26T10:00:00Z');

const LOCATIONS = [
  { id: '1', name: 'Ahmedabad', lat: '23.02000', lon: '72.57000' },
  { id: '2', name: 'Mumbai', lat: '19.08000', lon: '72.88000' },
  { id: '3', name: 'Delhi', lat: '28.61000', lon: '77.21000' },
];

interface FakeOptions {
  recentLocationIds?: string[];
  failObservationInsertOnCall?: number;
  locations?: typeof LOCATIONS;
}

// Records every SQL statement and hands back just enough rows for the code under test.
function fakePool({
  recentLocationIds = [],
  failObservationInsertOnCall,
  locations = LOCATIONS,
}: FakeOptions = {}) {
  const poolQueries: Array<{ sql: string; params: unknown[] }> = [];
  const clientQueries: Array<{ sql: string; params: unknown[] }> = [];
  let observationInserts = 0;
  let released = 0;
  let datasetId = 100;

  const query = jest.fn(async (sql: string, params: unknown[] = []) => {
    poolQueries.push({ sql, params });
    if (sql.includes('FROM locations')) {
      const only = params[0] as string[] | undefined;
      return {
        rows: only
          ? locations.filter(l => only.includes(l.name.toLowerCase()))
          : locations,
      };
    }
    if (sql.includes('INSERT INTO datasets')) {
      datasetId += 1;
      return { rows: [{ id: String(datasetId) }] };
    }
    if (sql.includes('FROM climate_observations')) {
      return {
        rows: [{ recent: recentLocationIds.includes(String(params[0])) }],
      };
    }
    return { rows: [] };
  });

  const client = {
    query: jest.fn(async (sql: string, params: unknown[] = []) => {
      clientQueries.push({ sql, params });
      if (sql.includes('INSERT INTO climate_observations')) {
        observationInserts += 1;
        if (observationInserts === failObservationInsertOnCall) {
          throw new Error('database exploded');
        }
        return { rows: [], rowCount: (params[2] as unknown[]).length };
      }
      return { rows: [], rowCount: 0 };
    }),
    release: jest.fn(() => {
      released += 1;
    }),
  };

  const pool = {
    query,
    connect: jest.fn(async () => client),
  } as unknown as Pool;
  return {
    pool,
    poolQueries,
    clientQueries,
    connect: pool.connect as jest.Mock,
    released: () => released,
  };
}

function fakeClient(
  behaviour: (call: number) => PowerMonthlyResponse | Error = () => response
) {
  let calls = 0;
  let inFlight = 0;
  let maxInFlight = 0;
  const fetchMonthly = jest.fn(async (_point: { lat: number; lon: number }) => {
    calls += 1;
    inFlight += 1;
    maxInFlight = Math.max(maxInFlight, inFlight);
    await Promise.resolve();
    inFlight -= 1;
    const next = behaviour(calls);
    if (next instanceof Error) {
      throw next;
    }
    return next;
  });
  return {
    client: { fetchMonthly } as NasaPowerClient,
    fetchMonthly,
    maxInFlight: () => maxInFlight,
  };
}

const deps = (pool: Pool, client: NasaPowerClient) => ({
  pool,
  client,
  logger,
  now: () => RETRIEVED_AT,
});

describe('ingestClimate', () => {
  it('stores every location in its own transaction: BEGIN, five series, COMMIT', async () => {
    const db = fakePool();
    const { client } = fakeClient();

    const summary = await ingestClimate(deps(db.pool, client));

    expect(summary.failed).toBe(0);
    expect(summary.results.map(r => r.status)).toEqual([
      'ingested',
      'ingested',
      'ingested',
    ]);
    const statements = db.clientQueries.map(q =>
      q.sql.startsWith('INSERT INTO climate_observations') ? 'INSERT' : q.sql
    );
    expect(statements).toEqual([
      ...Array.from({ length: 3 }, () => [
        'BEGIN',
        'INSERT',
        'INSERT',
        'INSERT',
        'INSERT',
        'INSERT',
        'COMMIT',
      ]).flat(),
    ]);
    expect(db.released()).toBe(3);
  });

  it('writes the five dataset rows once, before any observation', async () => {
    const db = fakePool();
    const { client } = fakeClient();

    await ingestClimate(deps(db.pool, client));

    expect(
      db.poolQueries.filter(q => q.sql.includes('INSERT INTO datasets'))
    ).toHaveLength(5);
  });

  it('sends the cleaned months: no annual keys, no -999, solar from 1984, the real retrieval time', async () => {
    const db = fakePool();
    const { client } = fakeClient();

    await ingestClimate(deps(db.pool, client), { only: ['Ahmedabad'] });

    const inserts = db.clientQueries.filter(q =>
      q.sql.startsWith('INSERT INTO climate_observations')
    );
    expect(inserts).toHaveLength(5);
    const [temperature, , , , solar] = inserts.map(q => q.params);

    expect(temperature[0]).toBe(1); // location id
    expect((temperature[2] as string[])[0]).toBe('1981-01-01');
    expect((temperature[2] as string[]).length).toBe(540);
    expect((solar[2] as string[])[0]).toBe('1984-01-01');
    expect((solar[3] as unknown[]).includes(-999)).toBe(false);
    expect(temperature[4]).toBe('v2.10.1');
    expect(temperature[5]).toBe(RETRIEVED_AT);
  });

  it('asks NASA for each location at its own coordinates, one request at a time', async () => {
    const db = fakePool();
    const fake = fakeClient();

    await ingestClimate(deps(db.pool, fake.client));

    expect(fake.fetchMonthly.mock.calls.map(call => call[0])).toEqual([
      { lat: 23.02, lon: 72.57 },
      { lat: 19.08, lon: 72.88 },
      { lat: 28.61, lon: 77.21 },
    ]);
    expect(fake.maxInFlight()).toBe(1);
  });

  it('reports the latest real month per variable', async () => {
    const db = fakePool();
    const { client } = fakeClient();

    const summary = await ingestClimate(deps(db.pool, client), {
      only: ['Ahmedabad'],
    });

    expect(summary.results[0].latest).toEqual({
      temperature: '2025-12-01',
      precipitation: '2025-12-01',
      humidity: '2025-12-01',
      wind: '2025-12-01',
      solar: '2025-12-01',
    });
    expect(summary.results[0].observations).toBe(540 * 4 + 42 * 12);
  });

  describe('only', () => {
    it('limits the run to the named places, case-insensitively', async () => {
      const db = fakePool();
      const fake = fakeClient();

      const summary = await ingestClimate(deps(db.pool, fake.client), {
        only: ['MUMBAI', 'delhi'],
      });

      expect(summary.results.map(r => r.location)).toEqual(['Mumbai', 'Delhi']);
      expect(fake.fetchMonthly).toHaveBeenCalledTimes(2);
    });

    it('fails clearly when no place matches', async () => {
      const db = fakePool();
      const { client } = fakeClient();

      await expect(
        ingestClimate(deps(db.pool, client), { only: ['Atlantis'] })
      ).rejects.toThrow(/No supported location matches: Atlantis/);
    });

    it('fails clearly when there are no locations at all', async () => {
      const db = fakePool({ locations: [] });
      const { client } = fakeClient();

      await expect(ingestClimate(deps(db.pool, client))).rejects.toThrow(
        /seed/
      );
    });
  });

  describe('dry run', () => {
    it('fetches and checks everything but writes nothing, not even datasets', async () => {
      const db = fakePool();
      const fake = fakeClient();

      const summary = await ingestClimate(deps(db.pool, fake.client), {
        dryRun: true,
      });

      expect(summary.results.map(r => r.status)).toEqual([
        'dry-run',
        'dry-run',
        'dry-run',
      ]);
      expect(summary.results[0].observations).toBeGreaterThan(0);
      expect(fake.fetchMonthly).toHaveBeenCalledTimes(3);
      expect(db.connect).not.toHaveBeenCalled();
      expect(db.poolQueries.some(q => q.sql.includes('INSERT'))).toBe(false);
    });

    it('still reports a failure when the data is bad', async () => {
      const db = fakePool();
      const bad = structuredClone(response);
      bad.parameters.T2M.units = 'K';
      const { client } = fakeClient(() => bad);

      const summary = await ingestClimate(deps(db.pool, client), {
        dryRun: true,
      });

      expect(summary.abortedReason).toMatch(/unit_mismatch/);
    });
  });

  describe('resume', () => {
    it('skips places ingested recently, without calling NASA for them', async () => {
      const db = fakePool({ recentLocationIds: ['1', '3'] });
      const fake = fakeClient();

      const summary = await ingestClimate(deps(db.pool, fake.client), {
        resume: true,
      });

      expect(summary.results.map(r => r.status)).toEqual([
        'skipped',
        'ingested',
        'skipped',
      ]);
      expect(fake.fetchMonthly).toHaveBeenCalledTimes(1);
    });

    it('does not check for recent data unless asked to', async () => {
      const db = fakePool({ recentLocationIds: ['1', '2', '3'] });
      const fake = fakeClient();

      await ingestClimate(deps(db.pool, fake.client));

      expect(fake.fetchMonthly).toHaveBeenCalledTimes(3);
    });

    it('looks back 12 hours by default and honours a custom window', async () => {
      const db = fakePool();
      const { client } = fakeClient();

      await ingestClimate(deps(db.pool, client), {
        resume: true,
        only: ['Ahmedabad'],
      });
      await ingestClimate(deps(db.pool, client), {
        resume: true,
        resumeWithinHours: 48,
        only: ['Ahmedabad'],
      });

      const lookups = db.poolQueries.filter(q =>
        q.sql.includes('FROM climate_observations')
      );
      expect(lookups.map(q => q.params[1])).toEqual([12, 48]);
    });
  });

  describe('failures', () => {
    it('records a failed place and carries on with the next one', async () => {
      const db = fakePool();
      const { client } = fakeClient(call =>
        call === 2
          ? new NasaPowerError('network', 'Could not reach NASA POWER')
          : response
      );

      const summary = await ingestClimate(deps(db.pool, client));

      expect(summary.results.map(r => r.status)).toEqual([
        'ingested',
        'failed',
        'ingested',
      ]);
      expect(summary.failed).toBe(1);
      expect(summary.results[1].error).toMatch(/Could not reach/);
      expect(summary.abortedReason).toBeUndefined();
    });

    it('rolls back a place whose database write fails, and releases the connection', async () => {
      const db = fakePool({ failObservationInsertOnCall: 3 });
      const { client } = fakeClient();

      const summary = await ingestClimate(deps(db.pool, client), {
        only: ['Ahmedabad'],
      });

      expect(summary.results[0]).toMatchObject({
        status: 'failed',
        error: 'database exploded',
      });
      const sqls = db.clientQueries.map(q => q.sql);
      expect(sqls).toContain('ROLLBACK');
      expect(sqls).not.toContain('COMMIT');
      expect(db.released()).toBe(1);
    });

    it.each(['unit_mismatch', 'invalid_response', 'rate_limited'] as const)(
      'stops the whole run on a systemic "%s" error instead of repeating it for every place',
      async kind => {
        const db = fakePool();
        const fake = fakeClient(
          () => new NasaPowerError(kind, 'something changed')
        );

        const summary = await ingestClimate(deps(db.pool, fake.client));

        expect(fake.fetchMonthly).toHaveBeenCalledTimes(1);
        expect(summary.results).toHaveLength(1);
        expect(summary.abortedReason).toBe(`${kind}: something changed`);
        expect(summary.failed).toBe(1);
      }
    );

    it('does not stop the run for a one-off 422 on a single place', async () => {
      const db = fakePool();
      const { client } = fakeClient(call =>
        call === 1
          ? new NasaPowerError(
              'validation',
              'NASA POWER rejected the request',
              422
            )
          : response
      );

      const summary = await ingestClimate(deps(db.pool, client));

      expect(summary.results.map(r => r.status)).toEqual([
        'failed',
        'ingested',
        'ingested',
      ]);
      expect(summary.abortedReason).toBeUndefined();
    });
  });
});
