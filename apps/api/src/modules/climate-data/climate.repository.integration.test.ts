import type { Pool, PoolClient } from 'pg';

import { createLogger } from '../../config/logger';
import { createPool } from '../../database/pool';
import { NASA_POWER_VARIABLES } from '../../providers/nasa-power/datasets';

import { upsertDatasets, upsertObservations } from './climate.repository';

// Real SQL against the migrated database. Skipped unless you opt in:
//   TEST_DATABASE_URL="$DATABASE_URL" yarn workspace api test climate.repository.integration
// Every test runs inside a transaction that is rolled back, so nothing is left behind.
const url = process.env.TEST_DATABASE_URL;
const describeDb = url ? describe : describe.skip;

describeDb('climate observations (real database)', () => {
  let pool: Pool;
  let db: PoolClient;
  let locationId: number;
  let temperatureId: number;
  let solarId: number;
  const retrievedAt = new Date('2026-11-26T10:00:00Z');

  beforeAll(() => {
    pool = createPool(url as string, createLogger('silent'));
  });

  afterAll(async () => {
    await pool.end();
  });

  beforeEach(async () => {
    db = await pool.connect();
    await db.query('BEGIN');
    const location = await db.query<{ id: string }>(
      "SELECT id FROM locations WHERE name = 'Ahmedabad' AND level = 'city'"
    );
    locationId = Number(location.rows[0].id);
    const ids = await upsertDatasets(db, NASA_POWER_VARIABLES);
    temperatureId = ids.get('temperature') as number;
    solarId = ids.get('solar') as number;
  });

  afterEach(async () => {
    await db.query('ROLLBACK');
    db.release();
  });

  const read = async (datasetId = temperatureId) =>
    (
      await db.query<{
        period_start: string;
        value: string | null;
        quality_flag: string;
      }>(
        `SELECT to_char(period_start, 'YYYY-MM-DD') AS period_start, value, quality_flag
         FROM climate_observations
         WHERE location_id = $1 AND dataset_id = $2 ORDER BY period_start`,
        [locationId, datasetId]
      )
    ).rows;

  // A failing statement aborts the transaction; a savepoint lets the test carry on afterwards.
  const expectRejected = async (
    sql: string,
    params: unknown[],
    message: RegExp
  ) => {
    await db.query('SAVEPOINT attempt');
    await expect(db.query(sql, params)).rejects.toThrow(message);
    await db.query('ROLLBACK TO SAVEPOINT attempt');
  };

  const insertRaw = `INSERT INTO climate_observations
    (location_id, dataset_id, period_start, granularity, value, quality_flag, provider_version, retrieved_at)
    VALUES ($1, $2, $3, $4, $5, $6, 'v2', now())`;

  describe('datasets', () => {
    it('accepts the satellite_derived data type for solar (migration 004)', async () => {
      const { rows } = await db.query<{ data_type: string }>(
        'SELECT data_type FROM datasets WHERE id = $1',
        [solarId]
      );

      expect(rows[0].data_type).toBe('satellite_derived');
    });

    it('still rejects a data type nobody defined', async () => {
      await expectRejected(
        "UPDATE datasets SET data_type = 'guess' WHERE id = $1",
        [solarId],
        /datasets_data_type_check/
      );
    });

    it('is idempotent: writing the dataset rows twice keeps one row per variable', async () => {
      const again = await upsertDatasets(db, NASA_POWER_VARIABLES);

      expect(again.get('temperature')).toBe(temperatureId);
      const { rows } = await db.query<{ n: string }>(
        "SELECT count(*) AS n FROM datasets WHERE provider = 'NASA POWER'"
      );
      expect(Number(rows[0].n)).toBe(5);
    });
  });

  describe('upsertObservations', () => {
    const observations = [
      { periodStart: '2020-01-01', value: 17.49 },
      { periodStart: '2020-02-01', value: 0 },
      { periodStart: '2020-03-01', value: null },
      { periodStart: '2020-04-01', value: 33.51 },
    ];
    const input = () => ({
      locationId,
      datasetId: temperatureId,
      providerVersion: 'v2.10.1',
      retrievedAt,
      observations,
    });

    it('stores values, keeps a real zero as 0, and stores a gap as NULL flagged provider_fill', async () => {
      await upsertObservations(db, input());

      expect(await read()).toEqual([
        { period_start: '2020-01-01', value: '17.49', quality_flag: 'ok' },
        { period_start: '2020-02-01', value: '0', quality_flag: 'ok' },
        {
          period_start: '2020-03-01',
          value: null,
          quality_flag: 'provider_fill',
        },
        { period_start: '2020-04-01', value: '33.51', quality_flag: 'ok' },
      ]);
    });

    it('is idempotent: running it twice leaves four rows, not eight', async () => {
      await upsertObservations(db, input());
      await upsertObservations(db, input());

      expect(await read()).toHaveLength(4);
    });

    it('updates a revised value in place, and fills a gap that NASA later publishes', async () => {
      await upsertObservations(db, input());

      await upsertObservations(db, {
        ...input(),
        providerVersion: 'v2.11.0',
        retrievedAt: new Date('2026-12-26T10:00:00Z'),
        observations: [
          { periodStart: '2020-01-01', value: 17.5 },
          { periodStart: '2020-03-01', value: 26.12 },
        ],
      });

      const rows = await read();
      expect(rows).toHaveLength(4);
      expect(rows[0]).toMatchObject({ value: '17.5', quality_flag: 'ok' });
      expect(rows[2]).toMatchObject({ value: '26.12', quality_flag: 'ok' });
      const meta = await db.query<{ provider_version: string }>(
        `SELECT provider_version FROM climate_observations
         WHERE location_id = $1 AND dataset_id = $2 AND period_start = '2020-01-01'`,
        [locationId, temperatureId]
      );
      expect(meta.rows[0].provider_version).toBe('v2.11.0');
    });

    it('keeps variables apart: the same month can exist once per dataset', async () => {
      await upsertObservations(db, input());
      await upsertObservations(db, {
        ...input(),
        datasetId: solarId,
        observations: [{ periodStart: '2020-01-01', value: 4.4215 }],
      });

      expect(await read(solarId)).toEqual([
        { period_start: '2020-01-01', value: '4.4215', quality_flag: 'ok' },
      ]);
      expect(await read(temperatureId)).toHaveLength(4);
    });

    it('stores a series of 540 months in one statement', async () => {
      const months = Array.from({ length: 540 }, (_, i) => ({
        periodStart: `${1981 + Math.floor(i / 12)}-${String(
          (i % 12) + 1
        ).padStart(2, '0')}-01`,
        value: 20 + (i % 12),
      }));

      await upsertObservations(db, { ...input(), observations: months });

      expect(await read()).toHaveLength(540);
    });
  });

  describe('table rules (the database says no, whatever the code does)', () => {
    it('rejects a NULL value that is not flagged provider_fill, and the reverse', async () => {
      await expectRejected(
        insertRaw,
        [locationId, temperatureId, '2020-01-01', 'month', null, 'ok'],
        /value_matches_flag/
      );
      await expectRejected(
        insertRaw,
        [locationId, temperatureId, '2020-01-01', 'month', 5, 'provider_fill'],
        /value_matches_flag/
      );
    });

    it('rejects a month that does not start on the 1st, and a year that does not start on 1 January', async () => {
      await expectRejected(
        insertRaw,
        [locationId, temperatureId, '2020-01-15', 'month', 5, 'ok'],
        /period_start_aligned/
      );
      await expectRejected(
        insertRaw,
        [locationId, temperatureId, '2020-03-01', 'year', 5, 'ok'],
        /period_start_aligned/
      );
    });

    it('accepts a year that starts on 1 January', async () => {
      await db.query(insertRaw, [
        locationId,
        temperatureId,
        '2020-01-01',
        'year',
        26.8,
        'ok',
      ]);

      expect(await read()).toHaveLength(1);
    });

    it('rejects an unknown granularity and an unknown quality flag', async () => {
      await expectRejected(
        insertRaw,
        [locationId, temperatureId, '2020-01-01', 'week', 5, 'ok'],
        /granularity_check/
      );
      await expectRejected(
        insertRaw,
        [locationId, temperatureId, '2020-01-01', 'month', 5, 'maybe'],
        /quality_flag_check/
      );
    });

    it('rejects a duplicate of the same location, dataset, month and granularity', async () => {
      await db.query(insertRaw, [
        locationId,
        temperatureId,
        '2020-01-01',
        'month',
        5,
        'ok',
      ]);

      await expectRejected(
        insertRaw,
        [locationId, temperatureId, '2020-01-01', 'month', 6, 'ok'],
        /duplicate key/
      );
    });

    it('rejects an observation for a location or dataset that does not exist', async () => {
      await expectRejected(
        insertRaw,
        [999_999_999, temperatureId, '2020-01-01', 'month', 5, 'ok'],
        /foreign key/
      );
      await expectRejected(
        insertRaw,
        [locationId, 999_999_999, '2020-01-01', 'month', 5, 'ok'],
        /foreign key/
      );
    });

    it('refuses to delete a dataset that still has observations', async () => {
      await upsertObservations(db, {
        locationId,
        datasetId: temperatureId,
        providerVersion: 'v',
        retrievedAt,
        observations: [{ periodStart: '2020-01-01', value: 1 }],
      });

      await expectRejected(
        'DELETE FROM datasets WHERE id = $1',
        [temperatureId],
        /foreign key/
      );
    });

    it('has row level security on, so only the backend can read it', async () => {
      const { rows } = await db.query<{ relrowsecurity: boolean }>(
        "SELECT relrowsecurity FROM pg_class WHERE relname = 'climate_observations'"
      );

      expect(rows[0].relrowsecurity).toBe(true);
    });
  });
});
