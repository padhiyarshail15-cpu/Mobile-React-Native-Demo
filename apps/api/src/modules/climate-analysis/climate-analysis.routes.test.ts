import { readFileSync } from 'node:fs';
import path from 'node:path';

import request from 'supertest';

import { createApp } from '../../app';
import { createLogger } from '../../config/logger';
import {
  GISTEMP_ATTRIBUTION,
  GISTEMP_DATASETS,
  GISTEMP_LICENCE,
  GISTEMP_SOURCE_URL,
} from '../../providers/gistemp/datasets';
import { parseGlobalCsv } from '../../providers/gistemp/global';
import {
  NASA_POWER_ATTRIBUTION,
  NASA_POWER_LICENCE,
  NASA_POWER_SOURCE_URL,
  NASA_POWER_VARIABLES,
  type ClimateVariable,
} from '../../providers/nasa-power/datasets';

import type { MonthValue } from './analysis.types';
import type { ClimateAnalysisRepository } from './climate-analysis.repository';
import { createClimateAnalysisService } from './climate-analysis.service';
import type { DatasetInfo } from './indicators.types';

const ahmedabad = {
  id: 1,
  name: 'Ahmedabad',
  level: 'city' as const,
  representativeNote: null,
  lat: 23.02,
  lon: 72.57,
};

const datasets: DatasetInfo[] = NASA_POWER_VARIABLES.map((v, i) => ({
  id: i + 1,
  name: v.name,
  variable: v.variable,
  unit: v.unit,
  dataType: v.dataType,
  spatialResolution: v.spatialResolution,
  sourceUrl: NASA_POWER_SOURCE_URL,
  licence: NASA_POWER_LICENCE,
  attribution: NASA_POWER_ATTRIBUTION,
  limitations: v.limitations,
}));

// 1981-2025 for temperature (a steady 20 °C, with 2025 at 21 °C) and nothing for the others.
// extra shifts every value, so a second place can be warmer.
const months = (extra = 0): MonthValue[] => {
  const list: MonthValue[] = [];
  for (let year = 1981; year <= 2025; year += 1) {
    for (let month = 1; month <= 12; month += 1) {
      list.push({ year, month, value: (year === 2025 ? 21 : 20) + extra });
    }
  }
  return list;
};

function setup(now?: () => Date) {
  const repository: jest.Mocked<ClimateAnalysisRepository> = {
    findLocation: jest.fn().mockResolvedValue(ahmedabad),
    listDatasets: jest.fn().mockResolvedValue(datasets),
    monthlyObservations: jest
      .fn()
      .mockResolvedValue(
        new Map<ClimateVariable, MonthValue[]>([['temperature', months()]])
      ),
    monthlyObservationsForVariable: jest
      .fn()
      .mockImplementation(async (_id, variable: ClimateVariable) =>
        variable === 'temperature' ? months() : []
      ),
    retrievalInfo: jest.fn().mockResolvedValue(
      new Map([
        [
          'temperature',
          {
            retrievedAt: new Date('2026-11-26T10:00:00Z'),
            providerVersion: 'v2.10.1',
          },
        ],
      ])
    ),
    markerPlaces: jest.fn().mockResolvedValue([]),
    gistempObservations: jest.fn(),
    globalAnomalies: jest.fn(),
    cruObservations: jest.fn(),
  };
  const app = createApp({
    corsOrigins: [],
    logger: createLogger('silent'),
    locations: {
      search: jest.fn(),
      popular: jest.fn(),
      nearest: jest.fn(),
      getById: jest.fn(),
    },
    climate: createClimateAnalysisService(repository, now),
  });
  return { app, repository };
}

describe('GET /api/v1/climate/indicators', () => {
  it('returns the baseline, every variable, the insight and the provenance', async () => {
    const { app, repository } = setup();

    const res = await request(app).get(
      '/api/v1/climate/indicators?locationId=1'
    );

    expect(res.status).toBe(200);
    expect(repository.findLocation).toHaveBeenCalledWith(1);
    expect(res.body.meta).toEqual({});
    expect(res.body.data.location).toEqual(ahmedabad);
    expect(res.body.data.baseline).toEqual({
      period: '1991–2020',
      startYear: 1991,
      endYear: 2020,
    });
    expect(Object.keys(res.body.data.variables)).toEqual([
      'temperature',
      'precipitation',
      'humidity',
      'wind',
      'solar',
    ]);
    expect(res.body.data.insight).toBe(
      'For Ahmedabad, the average temperature in 2025 was 21.0 °C, 1.0 °C above the 1991–2020 average of 20.0 °C.'
    );
  });

  it('gives temperature the full numbers and its provenance', async () => {
    const { app } = setup();

    const { body } = await request(app).get(
      '/api/v1/climate/indicators?locationId=1'
    );
    const temperature = body.data.variables.temperature;

    expect(temperature).toMatchObject({
      available: true,
      unit: '°C',
      baseline: { period: '1991–2020', value: 20, years: 30 },
      current: { kind: 'last_complete_year', label: '2025', anomaly: 1 },
      lastCompleteYear: { year: 2025, value: 21, anomaly: 1 },
      trend: { fromYear: 1981, toYear: 2025, years: 45 },
    });
    expect(temperature.provenance).toMatchObject({
      sourceName: 'NASA POWER',
      sourceUrl: NASA_POWER_SOURCE_URL,
      variable: 'Temperature at 2 Meters',
      sourceUnit: 'C',
      dataType: 'reanalysis',
      periodStart: '1981-01',
      periodEnd: '2025-12',
      baseline: '1991–2020',
      retrievedAt: '2026-11-26T10:00:00.000Z',
      providerVersion: 'v2.10.1',
      licence: NASA_POWER_LICENCE,
      attribution: NASA_POWER_ATTRIBUTION,
    });
    expect(temperature.provenance.limitations.length).toBeGreaterThan(0);
  });

  it('says "no data" for variables with nothing stored, without any made-up numbers', async () => {
    const { app } = setup();

    const { body } = await request(app).get(
      '/api/v1/climate/indicators?locationId=1'
    );
    const wind = body.data.variables.wind;

    expect(wind).toMatchObject({
      available: false,
      reason: 'no_data',
      unit: 'm/s',
      firstMonth: null,
      latestMonth: null,
    });
    expect(wind.baseline).toBeUndefined();
    expect(wind.current).toBeUndefined();
    expect(wind.provenance).toMatchObject({
      periodStart: null,
      retrievedAt: null,
    });
  });

  it('returns 404 LOCATION_NOT_FOUND for an unknown or unsupported location', async () => {
    const { app, repository } = setup();
    repository.findLocation.mockResolvedValue(null);

    const res = await request(app).get(
      '/api/v1/climate/indicators?locationId=999'
    );

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('LOCATION_NOT_FOUND');
    expect(repository.monthlyObservations).not.toHaveBeenCalled();
  });

  it.each([
    '',
    '?locationId=',
    '?locationId=abc',
    '?locationId=0',
    '?locationId=-1',
    '?locationId=1.5',
    '?locationId=1&locationId=2',
  ])('returns 400 VALIDATION_ERROR for %j', async query => {
    const { app, repository } = setup();

    const res = await request(app).get(`/api/v1/climate/indicators${query}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(repository.findLocation).not.toHaveBeenCalled();
  });
});

describe('GET /api/v1/climate/summary', () => {
  it('returns the headline and baseline but leaves out the trend and the yearly extremes', async () => {
    const { app } = setup();

    const res = await request(app).get('/api/v1/climate/summary?locationId=1');

    expect(res.status).toBe(200);
    const temperature = res.body.data.variables.temperature;
    expect(temperature.current.anomaly).toBe(1);
    expect(temperature.baseline.value).toBe(20);
    expect(temperature.provenance.sourceName).toBe('NASA POWER');
    expect(temperature.trend).toBeUndefined();
    expect(temperature.lastCompleteYear).toBeUndefined();
    expect(res.body.data.insight).toContain('Ahmedabad');
  });

  it('uses the same 404 and 400 rules', async () => {
    const { app, repository } = setup();
    repository.findLocation.mockResolvedValue(null);

    expect(
      (await request(app).get('/api/v1/climate/summary?locationId=5')).status
    ).toBe(404);
    expect(
      (await request(app).get('/api/v1/climate/summary?locationId=x')).status
    ).toBe(400);
  });
});

describe('GET /api/v1/climate/timeseries', () => {
  it('adds the 12 calendar-month baselines on monthly series only', async () => {
    const { app } = setup();

    const monthly = await request(app).get(
      '/api/v1/climate/timeseries?locationId=1&variable=temperature&granularity=month&from=2024&to=2025'
    );
    const yearly = await request(app).get(
      '/api/v1/climate/timeseries?locationId=1&variable=temperature&granularity=year&from=2024&to=2025'
    );

    expect(monthly.status).toBe(200);
    expect(monthly.body.data.baseline.monthly).toHaveLength(12);
    expect(monthly.body.data.baseline.monthly[0]).toEqual({
      month: 1,
      value: 20,
    });
    expect(yearly.body.data.baseline.monthly).toBeNull();
  });
  it('returns one point per year, with the baseline and the min, max and range', async () => {
    const { app, repository } = setup();

    const res = await request(app).get(
      '/api/v1/climate/timeseries?locationId=1&variable=temperature&from=2024&to=2025'
    );

    expect(res.status).toBe(200);
    expect(res.body.meta).toEqual({});
    expect(res.body.data).toMatchObject({
      location: ahmedabad,
      variable: 'temperature',
      unit: '°C',
      granularity: 'year',
      from: 2024,
      to: 2025,
      baseline: { period: '1991–2020', value: 20, years: 30 },
      stats: {
        min: { period: '2024', value: 20 },
        max: { period: '2025', value: 21 },
        range: 1,
      },
    });
    expect(res.body.data.points).toEqual([
      {
        period: '2024',
        value: 20,
        status: 'ok',
        monthsWithData: 12,
        completeness: 100,
      },
      {
        period: '2025',
        value: 21,
        status: 'ok',
        monthsWithData: 12,
        completeness: 100,
      },
    ]);
    expect(res.body.data.provenance).toMatchObject({
      sourceName: 'NASA POWER',
      periodStart: '2024-01',
      periodEnd: '2025-12',
      baseline: '1991–2020',
    });
    // The baseline years are always loaded, even though the caller only asked for 2024-2025.
    expect(repository.monthlyObservationsForVariable).toHaveBeenCalledWith(
      1,
      'temperature',
      1991,
      2025
    );
  });

  it('returns one point per month when granularity=month', async () => {
    const { app } = setup();

    const { body } = await request(app).get(
      '/api/v1/climate/timeseries?locationId=1&variable=temperature&granularity=month&from=2025&to=2025'
    );

    expect(body.data.granularity).toBe('month');
    expect(body.data.points).toHaveLength(12);
    expect(body.data.points[0]).toEqual({
      period: '2025-01',
      value: 21,
      status: 'ok',
      monthsWithData: 1,
      completeness: 100,
    });
  });

  it('defaults from to 1981 and to to the current year', async () => {
    const { app } = setup();

    const { body } = await request(app).get(
      '/api/v1/climate/timeseries?locationId=1&variable=temperature'
    );

    expect(body.data.granularity).toBe('year');
    expect(body.data.from).toBe(1981);
    expect(body.data.to).toBe(new Date().getUTCFullYear());
    expect(body.data.points[0].period).toBe('1981');
  });

  it('gives a variable with no stored data empty points, no stats and no baseline', async () => {
    const { app } = setup();

    const { body } = await request(app).get(
      '/api/v1/climate/timeseries?locationId=1&variable=wind&from=2024&to=2025'
    );

    expect(body.data.baseline).toBeNull();
    expect(body.data.stats).toBeNull();
    expect(body.data.provenance.periodStart).toBeNull();
    expect(body.data.points.map((p: { status: string }) => p.status)).toEqual([
      'missing',
      'missing',
    ]);
    expect(body.data.points[0].value).toBeNull();
  });

  it('returns 404 LOCATION_NOT_FOUND for an unknown location', async () => {
    const { app, repository } = setup();
    repository.findLocation.mockResolvedValue(null);

    const res = await request(app).get(
      '/api/v1/climate/timeseries?locationId=999&variable=temperature&from=2024&to=2025'
    );

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('LOCATION_NOT_FOUND');
  });

  it('returns 400 INVALID_RANGE when from is after to, without touching the database', async () => {
    const { app, repository } = setup();

    const res = await request(app).get(
      '/api/v1/climate/timeseries?locationId=1&variable=temperature&from=2024&to=2020'
    );

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_RANGE');
    expect(repository.findLocation).not.toHaveBeenCalled();
  });

  it.each([
    '?locationId=1&variable=pressure',
    '?locationId=1',
    '?locationId=1&variable=temperature&granularity=week',
    '?locationId=1&variable=temperature&from=81',
    '?locationId=1&variable=temperature&from=1980',
    '?locationId=1&variable=temperature&to=2101',
    '?locationId=1&variable=temperature&from=abcd',
    '?locationId=1&variable=temperature&from=2020&from=2021',
  ])('returns 400 VALIDATION_ERROR for %j', async query => {
    const { app, repository } = setup();

    const res = await request(app).get(`/api/v1/climate/timeseries${query}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(repository.findLocation).not.toHaveBeenCalled();
  });
});

describe('POST /api/v1/climate/compare', () => {
  const mumbai = {
    id: 2,
    name: 'Mumbai',
    level: 'city' as const,
    representativeNote: null,
    lat: 19.07,
    lon: 72.88,
  };

  // Place 1 is Ahmedabad (20 °C, 21 °C in 2025); place 2 is Mumbai, 2 °C warmer; 99 is unknown.
  function compareApp(now: Date = new Date('2026-12-01T00:00:00Z')) {
    const places = new Map([
      [1, ahmedabad],
      [2, mumbai],
    ]);
    const repository: jest.Mocked<ClimateAnalysisRepository> = {
      findLocation: jest.fn(async (id: number) => places.get(id) ?? null),
      listDatasets: jest.fn().mockResolvedValue(datasets),
      monthlyObservations: jest.fn().mockResolvedValue(new Map()),
      monthlyObservationsForVariable: jest
        .fn()
        .mockImplementation(async (id: number, variable: ClimateVariable) =>
          variable === 'temperature' ? months(id === 2 ? 2 : 0) : []
        ),
      retrievalInfo: jest.fn().mockResolvedValue(new Map()),
      markerPlaces: jest.fn().mockResolvedValue([]),
      gistempObservations: jest.fn(),
      globalAnomalies: jest.fn(),
      cruObservations: jest.fn(),
    };
    const app = createApp({
      corsOrigins: [],
      logger: createLogger('silent'),
      locations: {
        search: jest.fn(),
        popular: jest.fn(),
        nearest: jest.fn(),
        getById: jest.fn(),
      },
      climate: createClimateAnalysisService(repository, () => now),
    });
    return { app, repository };
  }

  const compare = (app: ReturnType<typeof compareApp>['app'], body: unknown) =>
    request(app)
      .post('/api/v1/climate/compare')
      .send(body as object);

  it('compares two places year by year, with a takeaway and the disclosed facts', async () => {
    const { app } = compareApp();

    const res = await compare(app, {
      locationIds: [1, 2],
      variable: 'temperature',
      from: 2023,
      to: 2025,
    });

    expect(res.status).toBe(200);
    expect(res.body.meta).toEqual({});
    expect(res.body.data).toMatchObject({
      variable: 'temperature',
      unit: '°C',
      baseline: { period: '1991–2020' },
      from: 2023,
      to: 2025,
      overlap: { from: 2023, to: 2025, years: 3 },
      differences: [],
    });
    expect(res.body.data.points).toEqual([
      { period: '2023', a: 20, b: 22, difference: 2 },
      { period: '2024', a: 20, b: 22, difference: 2 },
      { period: '2025', a: 21, b: 23, difference: 2 },
    ]);
    expect(res.body.data.locations[1]).toMatchObject({
      id: 2,
      name: 'Mumbai',
      lat: 19.07,
      lon: 72.88,
      resolution: expect.any(String),
    });
    expect(res.body.data.summaries).toEqual([
      { locationId: 1, baseline: 20, year: 2025, value: 21, anomaly: 1 },
      { locationId: 2, baseline: 22, year: 2025, value: 23, anomaly: 1 },
    ]);
    expect(res.body.data.takeaway).toBe(
      'In 2025, the average temperature was 21.0 °C in Ahmedabad and 23.0 °C in Mumbai, so Mumbai was 2.0 °C warmer than Ahmedabad. ' +
        'Compared with the 1991–2020 average for each place, Ahmedabad was 1.0 °C above average and Mumbai was 1.0 °C above average.'
    );
    expect(res.body.data.provenance.sourceName).toBe('NASA POWER');
  });

  it('uses the last ten years, ending this year, when no range is given', async () => {
    const { app } = compareApp(new Date('2026-12-01T00:00:00Z'));

    const res = await compare(app, {
      locationIds: [1, 2],
      variable: 'temperature',
    });

    expect(res.status).toBe(200);
    expect(res.body.data.from).toBe(2017);
    expect(res.body.data.to).toBe(2026);
    expect(res.body.data.points).toHaveLength(10);
    // 2026 has no stored months, so it is a gap and the overlap stops at 2025.
    expect(res.body.data.points[9]).toEqual({
      period: '2026',
      a: null,
      b: null,
      difference: null,
    });
    expect(res.body.data.overlap).toEqual({ from: 2017, to: 2025, years: 9 });
  });

  it('refuses with 422 and a reason per place when a variable has no data', async () => {
    const { app } = compareApp();

    const res = await compare(app, {
      locationIds: [1, 2],
      variable: 'precipitation',
      from: 2023,
      to: 2025,
    });

    expect(res.status).toBe(422);
    expect(res.body.error).toEqual({
      code: 'INCOMPATIBLE_DATASETS',
      message: 'These places cannot be compared fairly',
      details: [
        {
          field: 'locationIds',
          message:
            'There is no precipitation data for Ahmedabad from 2023 to 2025.',
        },
        {
          field: 'locationIds',
          message:
            'There is no precipitation data for Mumbai from 2023 to 2025.',
        },
      ],
    });
  });

  it('returns 404 when either place is unknown', async () => {
    const { app } = compareApp();

    const res = await compare(app, {
      locationIds: [1, 99],
      variable: 'temperature',
    });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('LOCATION_NOT_FOUND');
  });

  it('returns 400 INVALID_RANGE when from is after to', async () => {
    const { app, repository } = compareApp();

    const res = await compare(app, {
      locationIds: [1, 2],
      variable: 'temperature',
      from: 2024,
      to: 2020,
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_RANGE');
    expect(repository.findLocation).not.toHaveBeenCalled();
  });

  it.each([
    ['the same place twice', { locationIds: [1, 1], variable: 'temperature' }],
    ['one place', { locationIds: [1], variable: 'temperature' }],
    ['three places', { locationIds: [1, 2, 3], variable: 'temperature' }],
    ['ids as text', { locationIds: ['1', '2'], variable: 'temperature' }],
    ['a negative id', { locationIds: [1, -2], variable: 'temperature' }],
    ['wind (not compared)', { locationIds: [1, 2], variable: 'wind' }],
    ['no variable', { locationIds: [1, 2] }],
    [
      'a short year',
      { locationIds: [1, 2], variable: 'temperature', from: 81 },
    ],
    [
      'a year as text',
      { locationIds: [1, 2], variable: 'temperature', to: '2025' },
    ],
    ['no body', undefined],
  ])('returns 400 VALIDATION_ERROR for %s', async (_name, body) => {
    const { app, repository } = compareApp();

    const res = await compare(app, body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(repository.findLocation).not.toHaveBeenCalled();
  });
});

describe('GET /api/v1/climate/map-markers', () => {
  // One place with 1991-2025 temperatures: 20 °C every year, 21 °C in 2025.
  const places = () => [{ location: ahmedabad, months: months() }];

  function markersApp(clock: { now: Date }) {
    const repository: jest.Mocked<ClimateAnalysisRepository> = {
      findLocation: jest.fn(),
      listDatasets: jest.fn().mockResolvedValue(datasets),
      monthlyObservations: jest.fn(),
      monthlyObservationsForVariable: jest.fn(),
      retrievalInfo: jest.fn(),
      markerPlaces: jest.fn().mockImplementation(async () => places()),
      gistempObservations: jest.fn(),
      globalAnomalies: jest.fn(),
      cruObservations: jest.fn(),
    };
    const app = createApp({
      corsOrigins: [],
      logger: createLogger('silent'),
      locations: {
        search: jest.fn(),
        popular: jest.fn(),
        nearest: jest.fn(),
        getById: jest.fn(),
      },
      climate: createClimateAnalysisService(repository, () => clock.now),
    });
    return { app, repository };
  }

  it('returns one marker per place with a complete year, and the resolution', async () => {
    const { app } = markersApp({ now: new Date('2026-12-01T00:00:00Z') });

    const res = await request(app).get('/api/v1/climate/map-markers');

    expect(res.status).toBe(200);
    expect(res.body.meta).toEqual({});
    expect(res.body.data).toMatchObject({
      variable: 'temperature',
      unit: '°C',
      baseline: { period: '1991–2020' },
      resolution: datasets.find(d => d.variable === 'temperature')
        ?.spatialResolution,
    });
    expect(res.body.data.markers).toEqual([
      {
        id: 1,
        name: 'Ahmedabad',
        level: 'city',
        lat: 23.02,
        lon: 72.57,
        year: 2025,
        value: 21,
        anomaly: 1,
        representativeNote: null,
      },
    ]);
  });

  it('lets the app and browsers keep the answer for an hour', async () => {
    const { app } = markersApp({ now: new Date('2026-12-01T00:00:00Z') });

    const res = await request(app).get('/api/v1/climate/map-markers');

    expect(res.headers['cache-control']).toBe('public, max-age=3600');
  });

  it('reads the database once, then again only after the hour is up', async () => {
    const clock = { now: new Date('2026-12-01T00:00:00Z') };
    const { app, repository } = markersApp(clock);

    await request(app).get('/api/v1/climate/map-markers');
    clock.now = new Date('2026-12-01T00:59:00Z');
    await request(app).get('/api/v1/climate/map-markers');
    expect(repository.markerPlaces).toHaveBeenCalledTimes(1);

    clock.now = new Date('2026-12-01T01:00:01Z');
    await request(app).get('/api/v1/climate/map-markers');
    expect(repository.markerPlaces).toHaveBeenCalledTimes(2);
  });
});

describe('GET /api/v1/climate/warming', () => {
  // 250 km anomalies: 0 in 1951-1980, +0.9 from 1981 on.
  const anomalies: MonthValue[] = [];
  for (let year = 1951; year <= 2025; year += 1) {
    for (let month = 1; month <= 12; month += 1) {
      anomalies.push({ year, month, value: year <= 1980 ? 0 : 0.9 });
    }
  }

  function withGistemp(grid250: MonthValue[] = anomalies) {
    // The recent years follow the clock, so it is fixed here.
    const ctx = setup(() => new Date('2026-12-01T00:00:00Z'));
    ctx.repository.gistempObservations.mockResolvedValue({
      datasets: GISTEMP_DATASETS.map((d, i) => ({
        id: 50 + i,
        name: d.name,
        grid: d.grid,
        unit: d.unit,
        dataType: d.dataType,
        spatialResolution: d.spatialResolution,
        sourceUrl: GISTEMP_SOURCE_URL,
        licence: GISTEMP_LICENCE,
        attribution: GISTEMP_ATTRIBUTION,
        limitations: d.limitations,
      })),
      months: new Map([['250km', grid250]]),
      retrieval: new Map(),
    });
    return ctx;
  }

  it('returns the change since 1951-1980 with both temperatures', async () => {
    const { app, repository } = withGistemp();

    const res = await request(app).get('/api/v1/climate/warming?locationId=1');

    expect(res.status).toBe(200);
    expect(repository.gistempObservations).toHaveBeenCalledWith(1);
    expect(repository.monthlyObservationsForVariable).toHaveBeenCalledWith(
      1,
      'temperature',
      2016,
      2025
    );
    expect(res.body.meta).toEqual({});
    expect(res.body.data).toMatchObject({
      location: ahmedabad,
      available: true,
      unit: '°C',
      grid: '250km',
      change: 0.9,
      // 9 years at 20 °C and 2025 at 21 °C.
      recent: { label: '2016–2025', years: 10, value: 20.1 },
      baseline: {
        label: '1951–1980',
        years: 30,
        value: 19.2,
        estimated: true,
      },
    });
    expect(res.body.data.provenance.change.sourceName).toBe('NASA GISS');
    expect(res.body.data.provenance.temperature.sourceName).toBe('NASA POWER');
  });

  it('says why when there is no GISTEMP data yet', async () => {
    const { app } = withGistemp([]);

    const res = await request(app).get('/api/v1/climate/warming?locationId=1');

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      available: false,
      reason: 'no_data',
      change: null,
    });
  });

  it('answers 404 for an unknown place', async () => {
    const { app, repository } = withGistemp();
    repository.findLocation.mockResolvedValue(null);

    const res = await request(app).get(
      '/api/v1/climate/warming?locationId=999'
    );

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('LOCATION_NOT_FOUND');
    expect(repository.gistempObservations).not.toHaveBeenCalled();
  });

  it('rejects a bad locationId', async () => {
    const { app } = withGistemp();

    const res = await request(app).get('/api/v1/climate/warming?locationId=x');

    expect(res.status).toBe(400);
  });
});

describe('GET /api/v1/climate/global-warming', () => {
  const years = parseGlobalCsv(
    readFileSync(
      path.join(
        __dirname,
        '../../providers/gistemp/fixtures/GLB.Ts+dSST-2026-12-04.csv'
      ),
      'utf8'
    )
  );

  function withGlobal(stored = years) {
    const ctx = setup();
    ctx.repository.globalAnomalies.mockResolvedValue({
      dataset: null,
      years: stored,
      retrieval: null,
    });
    return ctx;
  }

  it('returns the world against 1850-1900 with the Paris lines', async () => {
    const { app, repository } = withGlobal();

    const res = await request(app).get('/api/v1/climate/global-warming');

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('public, max-age=3600');
    expect(res.body.data).toMatchObject({
      available: true,
      baseline: '1850–1900',
      offset: 0.1865,
      latest: { year: 2025, value: 1.3765 },
      recentMean: { label: '2016–2025', value: 1.2005 },
      thresholds: [1.5, 2],
    });
    expect(res.body.data.series).toHaveLength(146);
    expect(repository.globalAnomalies).toHaveBeenCalledTimes(1);
  });

  it('reuses the answer for an hour', async () => {
    const { app, repository } = withGlobal();

    await request(app).get('/api/v1/climate/global-warming');
    await request(app).get('/api/v1/climate/global-warming');

    expect(repository.globalAnomalies).toHaveBeenCalledTimes(1);
  });

  it('says why before the first ingest', async () => {
    const { app } = withGlobal([]);

    const res = await request(app).get('/api/v1/climate/global-warming');

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      available: false,
      reason: 'no_data',
      series: [],
    });
  });
});
