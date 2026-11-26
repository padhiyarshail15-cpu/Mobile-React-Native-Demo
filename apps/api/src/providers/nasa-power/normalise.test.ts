import { readFileSync } from 'node:fs';
import path from 'node:path';

import { NASA_POWER_VARIABLES } from './datasets';
import { NasaPowerError } from './errors';
import { normaliseMonthly } from './normalise';
import {
  powerMonthlyResponseSchema,
  type PowerMonthlyResponse,
} from './schema';

const load = (name: string): PowerMonthlyResponse =>
  powerMonthlyResponseSchema.parse(
    JSON.parse(
      readFileSync(path.join(__dirname, 'fixtures', name), 'utf8')
    ) as unknown
  );

const seriesOf = (
  point: ReturnType<typeof normaliseMonthly>,
  variable: string
) => {
  const found = point.series.find(series => series.variable === variable);
  if (!found) {
    throw new Error(`no series ${variable}`);
  }
  return found;
};

describe('normaliseMonthly (Ahmedabad, 1981-2025)', () => {
  const point = normaliseMonthly(load('monthly-ahmedabad-1981-2025.json'));

  it('returns one series per variable, in the order we ask for them', () => {
    expect(point.series.map(series => series.variable)).toEqual([
      'temperature',
      'precipitation',
      'humidity',
      'wind',
      'solar',
    ]);
  });

  it('keeps the provider version, sources and the grid cell elevation', () => {
    expect(point.providerVersion).toBe('v2.10.1');
    expect(point.sources).toEqual(
      expect.arrayContaining(['MERRA2', 'SRB', 'SYN1DEG'])
    );
    expect(point.elevationM).toBe(46.53);
  });

  it('skips the YYYY13 annual keys: 45 years give 540 months, not 585 values', () => {
    const temperature = seriesOf(point, 'temperature');

    expect(temperature.observations).toHaveLength(45 * 12);
    expect(
      temperature.observations.every(o =>
        /^\d{4}-(0[1-9]|1[0-2])-01$/.test(o.periodStart)
      )
    ).toBe(true);
    // 2020-13 would be read by JavaScript as January 2021; it must not appear at all.
    expect(
      temperature.observations.filter(o => o.periodStart === '2021-01-01')
    ).toHaveLength(1);
  });

  it('returns months in date order with real values', () => {
    const [first, second] = seriesOf(point, 'temperature').observations;

    expect(first).toEqual({ periodStart: '1981-01-01', value: 19.64 });
    expect(second).toEqual({ periodStart: '1981-02-01', value: 23.46 });
  });

  it('keeps a real zero as 0, not null', () => {
    const rain = seriesOf(point, 'precipitation').observations.find(
      o => o.periodStart === '2020-01-01'
    );

    expect(rain).toEqual({ periodStart: '2020-01-01', value: 0 });
  });

  it('drops the solar months before the first real value (1984) instead of storing -999 or 0', () => {
    const solar = seriesOf(point, 'solar');

    expect(solar.firstMonth).toBe('1984-01-01');
    expect(solar.observations[0].periodStart).toBe('1984-01-01');
    expect(solar.observations).toHaveLength(42 * 12);
    expect(solar.observations.some(o => o.value === -999)).toBe(false);
  });

  it('reports the latest real month per variable', () => {
    expect(seriesOf(point, 'temperature').latestMonth).toBe('2025-12-01');
    expect(seriesOf(point, 'solar').latestMonth).toBe('2025-12-01');
  });

  it('never produces a -999 value anywhere', () => {
    for (const series of point.series) {
      expect(series.observations.some(o => o.value === -999)).toBe(false);
    }
  });
});

describe('normaliseMonthly (the current, unfinished year)', () => {
  const point = normaliseMonthly(
    load('monthly-ahmedabad-2025-2026-partial.json'),
    NASA_POWER_VARIABLES.filter(v =>
      ['temperature', 'solar'].includes(v.variable)
    )
  );

  it('stops each variable at its own latest real month', () => {
    expect(seriesOf(point, 'temperature').latestMonth).toBe('2026-09-01');
    expect(seriesOf(point, 'solar').latestMonth).toBe('2026-07-01');
  });

  it('drops the months that are not published yet instead of storing them as gaps', () => {
    const temperature = seriesOf(point, 'temperature').observations;
    const solar = seriesOf(point, 'solar').observations;

    expect(temperature.at(-1)?.periodStart).toBe('2026-09-01');
    expect(solar.at(-1)?.periodStart).toBe('2026-07-01');
    expect(temperature.some(o => o.value === null)).toBe(false);
  });

  it('has no 2026 annual value to skip, and does not invent one', () => {
    const months2026 = seriesOf(point, 'temperature').observations.filter(o =>
      o.periodStart.startsWith('2026')
    );

    expect(months2026).toHaveLength(9);
  });
});

describe('normaliseMonthly (gaps inside the range)', () => {
  const base = load('monthly-ahmedabad-t2m-2020-2024.json');
  const temperatureOnly = NASA_POWER_VARIABLES.filter(
    v => v.variable === 'temperature'
  );

  it('keeps a gap between real values as null, and trims the ends', () => {
    const response: PowerMonthlyResponse = structuredClone(base);
    const t2m = response.properties.parameter.T2M;
    t2m['202001'] = -999;
    t2m['202007'] = -999;
    t2m['202412'] = -999;

    const series = seriesOf(
      normaliseMonthly(response, temperatureOnly),
      'temperature'
    );

    expect(series.firstMonth).toBe('2020-02-01');
    expect(series.latestMonth).toBe('2024-11-01');
    expect(
      series.observations.find(o => o.periodStart === '2020-07-01')
    ).toEqual({
      periodStart: '2020-07-01',
      value: null,
    });
    expect(series.observations.some(o => o.periodStart === '2020-01-01')).toBe(
      false
    );
    expect(series.observations.some(o => o.periodStart === '2024-12-01')).toBe(
      false
    );
  });

  it('returns an empty series, with no first or latest month, when nothing is real', () => {
    const response: PowerMonthlyResponse = structuredClone(base);
    for (const key of Object.keys(response.properties.parameter.T2M)) {
      response.properties.parameter.T2M[key] = -999;
    }

    const series = seriesOf(
      normaliseMonthly(response, temperatureOnly),
      'temperature'
    );

    expect(series.observations).toEqual([]);
    expect(series.firstMonth).toBeNull();
    expect(series.latestMonth).toBeNull();
  });

  it('uses the fill value the response declares', () => {
    const response: PowerMonthlyResponse = structuredClone(base);
    response.header.fill_value = -1;
    response.properties.parameter.T2M['202003'] = -1;

    const series = seriesOf(
      normaliseMonthly(response, temperatureOnly),
      'temperature'
    );

    expect(
      series.observations.find(o => o.periodStart === '2020-03-01')?.value
    ).toBeNull();
  });
});

describe('normaliseMonthly (failing loudly)', () => {
  const base = load('monthly-ahmedabad-t2m-2020-2024.json');
  const temperatureOnly = NASA_POWER_VARIABLES.filter(
    v => v.variable === 'temperature'
  );

  it('stops when a variable arrives in a different unit', () => {
    const response: PowerMonthlyResponse = structuredClone(base);
    response.parameters.T2M.units = 'K';

    expect(() => normaliseMonthly(response, temperatureOnly)).toThrow(
      NasaPowerError
    );
    expect(() => normaliseMonthly(response, temperatureOnly)).toThrow(
      /arrived in "K"/
    );
  });

  it('stops when a requested variable is missing from the response', () => {
    expect(() => normaliseMonthly(base)).toThrow(/no data for PRECTOTCORR/);
  });

  it.each(['2020', '20201', '202000x', '202014', '202000'])(
    'stops on the unexpected period key "%s"',
    key => {
      const response: PowerMonthlyResponse = structuredClone(base);
      response.properties.parameter.T2M[key] = 1;

      expect(() => normaliseMonthly(response, temperatureOnly)).toThrow(
        /Unexpected period key/
      );
    }
  );

  it('reports the failure as a NasaPowerError with a kind', () => {
    const response: PowerMonthlyResponse = structuredClone(base);
    response.parameters.T2M.units = 'K';

    try {
      normaliseMonthly(response, temperatureOnly);
      throw new Error('expected a throw');
    } catch (error) {
      expect((error as NasaPowerError).kind).toBe('unit_mismatch');
    }
  });
});

describe('dataset definitions', () => {
  it('describe the same units NASA reports in the saved response', () => {
    const response = load('monthly-ahmedabad-1981-2025.json');

    for (const definition of NASA_POWER_VARIABLES) {
      expect(response.parameters[definition.parameter].units).toBe(
        definition.unit
      );
      expect(response.parameters[definition.parameter].longname).toBe(
        definition.name
      );
    }
  });

  it('label solar as satellite-derived and the weather variables as reanalysis', () => {
    const byVariable = Object.fromEntries(
      NASA_POWER_VARIABLES.map(v => [v.variable, v.dataType])
    );

    expect(byVariable).toEqual({
      temperature: 'reanalysis',
      precipitation: 'reanalysis',
      humidity: 'reanalysis',
      wind: 'reanalysis',
      solar: 'satellite_derived',
    });
  });

  it('start solar in 1984 and the rest in 1981, with the grid size stated', () => {
    for (const definition of NASA_POWER_VARIABLES) {
      expect(definition.coverageStart).toBe(
        definition.variable === 'solar' ? '1984-01-01' : '1981-01-01'
      );
      expect(definition.spatialResolution).toMatch(/grid cell/);
      expect(definition.limitations.length).toBeGreaterThan(0);
    }
  });
});
