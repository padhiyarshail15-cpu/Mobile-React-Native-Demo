import {
  NASA_POWER_VARIABLES,
  NASA_POWER_PROVIDER,
} from '../../providers/nasa-power/datasets';

import {
  listIngestLocations,
  upsertDatasets,
  upsertObservations,
  wasIngestedRecently,
} from './climate.repository';

function fakeDb(rows: unknown[] = [], rowCount = 0) {
  const query = jest.fn().mockResolvedValue({ rows, rowCount });
  return { db: { query } as never, query };
}

describe('upsertObservations', () => {
  const input = {
    locationId: 7,
    datasetId: 3,
    providerVersion: 'v2.10.1',
    retrievedAt: new Date('2026-11-26T10:00:00Z'),
    observations: [
      { periodStart: '2020-01-01', value: 0 },
      { periodStart: '2020-02-01', value: null },
      { periodStart: '2020-03-01', value: 17.49 },
    ],
  };

  it('sends the months as two arrays, so one statement writes the whole series', async () => {
    const { db, query } = fakeDb([], 3);

    const written = await upsertObservations(db, input);

    expect(written).toBe(3);
    expect(query).toHaveBeenCalledTimes(1);
    const [sql, params] = query.mock.calls[0];
    expect(sql).toContain('unnest($3::date[], $4::numeric[])');
    expect(params).toEqual([
      7,
      3,
      ['2020-01-01', '2020-02-01', '2020-03-01'],
      [0, null, 17.49],
      'v2.10.1',
      input.retrievedAt,
    ]);
  });

  it('keeps a real zero as 0 and a gap as null, never mixing them up', async () => {
    const { db, query } = fakeDb();

    await upsertObservations(db, input);

    const values = query.mock.calls[0][1][3] as Array<number | null>;
    expect(values[0]).toBe(0);
    expect(values[1]).toBeNull();
  });

  it('flags a null as provider_fill and anything else as ok, inside the SQL', async () => {
    const { db, query } = fakeDb();

    await upsertObservations(db, input);

    expect(query.mock.calls[0][0]).toContain(
      "CASE WHEN m.value IS NULL THEN 'provider_fill' ELSE 'ok' END"
    );
  });

  it("updates rows that already exist, on exactly the table's unique key", async () => {
    const { db, query } = fakeDb();

    await upsertObservations(db, input);

    const sql = query.mock.calls[0][0] as string;
    expect(sql).toContain(
      'ON CONFLICT (location_id, dataset_id, period_start, granularity) DO UPDATE SET'
    );
    expect(sql).toContain('value = EXCLUDED.value');
    expect(sql).toContain('retrieved_at = EXCLUDED.retrieved_at');
  });

  it('keeps every value out of the SQL text', async () => {
    const { db, query } = fakeDb();

    await upsertObservations(db, input);

    const sql = query.mock.calls[0][0] as string;
    expect(sql).not.toContain('2020-01-01');
    expect(sql).not.toContain('17.49');
  });

  it('does nothing for an empty series', async () => {
    const { db, query } = fakeDb();

    await expect(
      upsertObservations(db, { ...input, observations: [] })
    ).resolves.toBe(0);
    expect(query).not.toHaveBeenCalled();
  });
});

describe('upsertDatasets', () => {
  it('writes one row per variable and returns each id', async () => {
    let id = 40;
    const query = jest.fn(async () => ({ rows: [{ id: String(++id) }] }));

    const ids = await upsertDatasets({ query } as never, NASA_POWER_VARIABLES);

    expect(query).toHaveBeenCalledTimes(5);
    expect(Object.fromEntries(ids)).toEqual({
      temperature: 41,
      precipitation: 42,
      humidity: 43,
      wind: 44,
      solar: 45,
    });
  });

  it('records the provider, units, honest data types, source, licence and limitations', async () => {
    const query = jest.fn(async () => ({ rows: [{ id: '1' }] }));

    await upsertDatasets({ query } as never, NASA_POWER_VARIABLES);

    const rows = (
      query.mock.calls as unknown as Array<[string, unknown[]]>
    ).map(call => call[1]);
    const solar = rows[4];
    expect(solar[0]).toBe(NASA_POWER_PROVIDER);
    expect(solar[2]).toBe('solar');
    expect(solar[3]).toBe('kW-hr/m^2/day');
    expect(solar[4]).toBe('satellite_derived');
    expect(solar[6]).toBe('1984-01-01');
    expect(solar[7]).toBe(
      'https://power.larc.nasa.gov/docs/services/api/temporal/monthly/'
    );
    expect(String(solar[9])).toMatch(
      /NASA Prediction Of Worldwide Energy Resources/
    );
    expect(Array.isArray(solar[10])).toBe(true);
    expect(rows[0][4]).toBe('reanalysis');
  });

  it("updates an existing row on the table's unique key instead of duplicating it", async () => {
    const query = jest.fn(async () => ({ rows: [{ id: '1' }] }));

    await upsertDatasets({ query } as never, NASA_POWER_VARIABLES.slice(0, 1));

    expect((query.mock.calls as unknown as Array<[string]>)[0][0]).toContain(
      'ON CONFLICT (provider, name, variable) DO UPDATE SET'
    );
  });
});

describe('listIngestLocations', () => {
  const rows = [{ id: '2', name: 'Mumbai', lat: '19.08000', lon: '72.88000' }];

  it('converts the strings pg returns into numbers', async () => {
    const { db } = fakeDb(rows);

    await expect(listIngestLocations(db)).resolves.toEqual([
      { id: 2, name: 'Mumbai', lat: 19.08, lon: 72.88 },
    ]);
  });

  it('lowercases the names it filters by and passes them as a parameter', async () => {
    const { db, query } = fakeDb(rows);

    await listIngestLocations(db, ['Mumbai', "O'Brien; DROP TABLE locations"]);

    const [sql, params] = query.mock.calls[0];
    expect(params).toEqual([['mumbai', "o'brien; drop table locations"]]);
    expect(sql).toContain('lower(name) = ANY($1::text[])');
    expect(sql).not.toMatch(/DROP TABLE/i);
  });

  it('only considers supported places', async () => {
    const { db, query } = fakeDb(rows);

    await listIngestLocations(db);

    expect(query.mock.calls[0][0]).toContain('WHERE supported');
  });
});

describe('wasIngestedRecently', () => {
  it('asks about one location and a number of hours, as parameters', async () => {
    const { db, query } = fakeDb([{ recent: true }]);

    await expect(wasIngestedRecently(db, 5, 12)).resolves.toBe(true);

    expect(query.mock.calls[0][1]).toEqual([5, 12]);
  });
});
