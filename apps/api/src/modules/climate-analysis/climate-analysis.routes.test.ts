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
