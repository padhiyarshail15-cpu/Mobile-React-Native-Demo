import request from 'supertest';

import { createApp } from '../../app';
import { createLogger } from '../../config/logger';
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
const months = (): MonthValue[] => {
  const list: MonthValue[] = [];
  for (let year = 1981; year <= 2025; year += 1) {
    for (let month = 1; month <= 12; month += 1) {
      list.push({ year, month, value: year === 2025 ? 21 : 20 });
    }
  }
  return list;
};

function setup() {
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
    climate: createClimateAnalysisService(repository),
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
