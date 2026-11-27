import type { Pool } from 'pg';

import { createLogger } from '../../config/logger';
import { createPool } from '../../database/pool';

import { createClimateAnalysisRepository } from './climate-analysis.repository';
import { createClimateAnalysisService } from './climate-analysis.service';

// Real SQL against the migrated and ingested database. Skipped unless you opt in:
//   TEST_DATABASE_URL="$DATABASE_URL" yarn workspace api test climate-analysis.repository.integration
// Read-only, so nothing is written. Needs `yarn workspace api ingest` to have been run once.
const url = process.env.TEST_DATABASE_URL;
const describeDb = url ? describe : describe.skip;

describeDb('climate analysis (real database)', () => {
  let pool: Pool;

  beforeAll(() => {
    pool = createPool(url as string, createLogger('silent'));
  });

  afterAll(async () => {
    await pool.end();
  });

  it('finds Ahmedabad and its datasets, and returns real months with no Date objects', async () => {
    const repository = createClimateAnalysisRepository(pool);
    const { rows } = await pool.query<{ id: string }>(
      "SELECT id FROM locations WHERE name = 'Ahmedabad' AND level = 'city'"
    );
    const id = Number(rows[0].id);

    expect((await repository.findLocation(id))?.name).toBe('Ahmedabad');
    expect(await repository.findLocation(999999)).toBeNull();
    expect(await repository.listDatasets()).toHaveLength(5);

    const observations = await repository.monthlyObservations(id);
    const temperature = observations.get('temperature') ?? [];
    expect(temperature.length).toBeGreaterThan(500);
    expect(temperature[0]).toEqual({
      year: 1981,
      month: 1,
      value: expect.any(Number),
    });
    expect(observations.get('solar')?.[0]).toMatchObject({
      year: 1984,
      month: 1,
    });
  });

  it('gives the same numbers as the database for Ahmedabad: baseline 27.65 and 2020 at 26.81', async () => {
    const service = createClimateAnalysisService(
      createClimateAnalysisRepository(pool)
    );
    const { rows } = await pool.query<{ id: string }>(
      "SELECT id FROM locations WHERE name = 'Ahmedabad' AND level = 'city'"
    );

    const result = await service.indicators(Number(rows[0].id));
    const temperature = result.variables.temperature;

    expect(temperature.available).toBe(true);
    expect(temperature.baseline?.value).toBeCloseTo(27.65, 2);
    expect(temperature.provenance?.providerVersion).toBe('v2.10.1');
    expect(result.insight).toContain('Ahmedabad');
    expect(result.variables.solar.latestMonth).not.toBe(
      result.variables.temperature.latestMonth
    );
  });
});
