import { GISTEMP_GLOBAL_DATASET } from '../../providers/gistemp/datasets';
import { NASA_POWER_PROVIDER } from '../../providers/nasa-power/datasets';

import { createClimateAnalysisRepository } from './climate-analysis.repository';

function fakeDb(...results: unknown[][]) {
  const query = jest.fn();
  for (const rows of results) {
    query.mockResolvedValueOnce({ rows, rowCount: rows.length });
  }
  return { db: { query } as never, query };
}

describe('findLocation', () => {
  it('only returns supported locations and turns the string id into a number', async () => {
    const { db, query } = fakeDb([
      {
        id: '1',
        name: 'Ahmedabad',
        level: 'city',
        representative_note: null,
        lat: '23.0200',
        lon: '72.5700',
      },
    ]);

    const found = await createClimateAnalysisRepository(db).findLocation(1);

    expect(found).toEqual({
      id: 1,
      name: 'Ahmedabad',
      level: 'city',
      representativeNote: null,
      lat: 23.02,
      lon: 72.57,
    });
    const [sql, params] = query.mock.calls[0];
    expect(sql).toContain('WHERE id = $1 AND supported');
    expect(params).toEqual([1]);
  });

  it('returns null when there is no such location', async () => {
    const { db } = fakeDb([]);

    expect(
      await createClimateAnalysisRepository(db).findLocation(999)
    ).toBeNull();
  });
});

describe('monthlyObservations', () => {
  it('groups rows by variable, converts numeric strings, and keeps a gap as null and 0 as 0', async () => {
    const { db, query } = fakeDb([
      { variable: 'temperature', year: 2020, month: 1, value: '17.49' },
      { variable: 'temperature', year: 2020, month: 2, value: null },
      { variable: 'precipitation', year: 2020, month: 1, value: '0' },
    ]);

    const result = await createClimateAnalysisRepository(
      db
    ).monthlyObservations(1);

    expect(result.get('temperature')).toEqual([
      { year: 2020, month: 1, value: 17.49 },
      { year: 2020, month: 2, value: null },
    ]);
    expect(result.get('precipitation')).toEqual([
      { year: 2020, month: 1, value: 0 },
    ]);
    expect(result.has('wind')).toBe(false);
    expect(query.mock.calls[0][1]).toEqual([1, 'NASA POWER']);
  });

  it('reads monthly rows only, oldest first, and extracts the date parts in SQL', async () => {
    const { db, query } = fakeDb([]);

    await createClimateAnalysisRepository(db).monthlyObservations(1);

    const sql = query.mock.calls[0][0] as string;
    expect(sql).toContain("o.granularity = 'month'");
    expect(sql).toContain('ORDER BY d.variable, o.period_start');
    expect(sql).toContain('EXTRACT(YEAR FROM o.period_start)::int');
    expect(sql).toContain('EXTRACT(MONTH FROM o.period_start)::int');
  });
});

describe('monthlyObservationsForVariable', () => {
  it('filters by place, provider, variable and the year range, and converts values', async () => {
    const { db, query } = fakeDb([
      { year: 2024, month: 1, value: '17.49' },
      { year: 2024, month: 2, value: null },
    ]);

    const months = await createClimateAnalysisRepository(
      db
    ).monthlyObservationsForVariable(1, 'temperature', 2024, 2025);

    expect(months).toEqual([
      { year: 2024, month: 1, value: 17.49 },
      { year: 2024, month: 2, value: null },
    ]);
    const [sql, params] = query.mock.calls[0];
    expect(sql).toContain("o.granularity = 'month'");
    expect(sql).toContain('d.variable = $3');
    expect(sql).toContain('o.period_start >= make_date($4::int, 1, 1)');
    expect(sql).toContain('o.period_start <  make_date($5::int + 1, 1, 1)');
    expect(params).toEqual([1, 'NASA POWER', 'temperature', 2024, 2025]);
  });
});

describe('listDatasets and retrievalInfo', () => {
  it('maps dataset columns to camelCase and filters on the provider', async () => {
    const { db, query } = fakeDb([
      {
        id: '3',
        name: 'Temperature at 2 Meters',
        variable: 'temperature',
        unit: 'C',
        data_type: 'reanalysis',
        spatial_resolution: '0.5°',
        source_url: 'https://example.test',
        licence: 'open',
        attribution: 'NASA',
        limitations: ['a'],
      },
    ]);

    const [dataset] = await createClimateAnalysisRepository(db).listDatasets();

    expect(dataset).toEqual({
      id: 3,
      name: 'Temperature at 2 Meters',
      variable: 'temperature',
      unit: 'C',
      dataType: 'reanalysis',
      spatialResolution: '0.5°',
      sourceUrl: 'https://example.test',
      licence: 'open',
      attribution: 'NASA',
      limitations: ['a'],
    });
    expect(query.mock.calls[0][1]).toEqual(['NASA POWER']);
  });

  it('returns the latest download time and provider version per variable', async () => {
    const when = new Date('2026-11-26T10:00:00Z');
    const { db, query } = fakeDb([
      { variable: 'solar', retrieved_at: when, provider_version: 'v2.10.1' },
    ]);

    const info = await createClimateAnalysisRepository(db).retrievalInfo(7);

    expect(info.get('solar')).toEqual({
      retrievedAt: when,
      providerVersion: 'v2.10.1',
    });
    expect(query.mock.calls[0][0]).toContain('GROUP BY d.variable');
    expect(query.mock.calls[0][1]).toEqual([7, 'NASA POWER']);
  });
});

describe('markerPlaces', () => {
  const row = (
    id: string,
    name: string,
    year: number,
    month: number,
    value: string | null
  ) => ({
    id,
    name,
    level: 'city',
    representative_note: null,
    lat: '23.0200',
    lon: '72.5700',
    year,
    month,
    value,
  });

  it('reads every supported place in one query and groups the months by place', async () => {
    const { db, query } = fakeDb([
      row('1', 'Ahmedabad', 1981, 1, '19.59'),
      row('1', 'Ahmedabad', 1981, 2, null),
      row('2', 'Mumbai', 1981, 1, '24.10'),
    ]);

    const places = await createClimateAnalysisRepository(db).markerPlaces();

    expect(places).toEqual([
      {
        location: {
          id: 1,
          name: 'Ahmedabad',
          level: 'city',
          representativeNote: null,
          lat: 23.02,
          lon: 72.57,
        },
        months: [
          { year: 1981, month: 1, value: 19.59 },
          { year: 1981, month: 2, value: null },
        ],
      },
      {
        location: expect.objectContaining({ id: 2, name: 'Mumbai' }),
        months: [{ year: 1981, month: 1, value: 24.1 }],
      },
    ]);
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('only asks for supported places, monthly NASA POWER temperature, in place and time order', async () => {
    const { db, query } = fakeDb([]);

    await createClimateAnalysisRepository(db).markerPlaces();

    const [sql, params] = query.mock.calls[0];
    expect(sql).toContain('WHERE l.supported');
    expect(sql).toContain("o.granularity = 'month'");
    expect(sql).toContain("d.variable = 'temperature'");
    expect(sql).toContain('ORDER BY l.id, o.period_start');
    expect(params).toEqual([NASA_POWER_PROVIDER]);
  });

  it('returns an empty list when nothing is stored', async () => {
    const { db } = fakeDb([]);

    expect(await createClimateAnalysisRepository(db).markerPlaces()).toEqual(
      []
    );
  });
});

describe('globalAnomalies', () => {
  const datasetRow = {
    id: '42',
    name: GISTEMP_GLOBAL_DATASET.name,
    unit: '°C',
    data_type: 'observed',
    spatial_resolution: 'Global mean (whole planet, land and ocean)',
    source_url: 'https://data.giss.nasa.gov/gistemp/',
    licence: 'NASA data',
    attribution: 'GISTEMP Team',
    limitations: ['A global average.'],
  };

  it('reads only the GISTEMP global series and turns numerics into numbers', async () => {
    const retrievedAt = new Date('2026-12-04T08:00:00Z');
    const { db, query } = fakeDb(
      [datasetRow],
      [
        { year: 1880, value: '-0.18' },
        { year: 1881, value: '-0.09' },
      ],
      [{ retrieved_at: retrievedAt, provider_version: 'v4 (2026-11-12)' }]
    );

    const result = await createClimateAnalysisRepository(db).globalAnomalies();

    expect(result).toEqual({
      dataset: {
        id: 42,
        name: GISTEMP_GLOBAL_DATASET.name,
        unit: '°C',
        dataType: 'observed',
        spatialResolution: 'Global mean (whole planet, land and ocean)',
        sourceUrl: 'https://data.giss.nasa.gov/gistemp/',
        licence: 'NASA data',
        attribution: 'GISTEMP Team',
        limitations: ['A global average.'],
      },
      years: [
        { year: 1880, value: -0.18 },
        { year: 1881, value: -0.09 },
      ],
      retrieval: { retrievedAt, providerVersion: 'v4 (2026-11-12)' },
    });
    for (const [sql, params] of query.mock.calls) {
      expect(sql).toContain('provider = $1');
      expect(params).toEqual(['NASA GISS', GISTEMP_GLOBAL_DATASET.name]);
    }
  });

  it('returns empty parts before the first ingest', async () => {
    const { db } = fakeDb(
      [],
      [],
      [{ retrieved_at: null, provider_version: null }]
    );

    expect(await createClimateAnalysisRepository(db).globalAnomalies()).toEqual(
      { dataset: null, years: [], retrieval: null }
    );
  });
});
