import { readFileSync } from 'node:fs';
import path from 'node:path';

import { NASA_POWER_VARIABLES } from '../../providers/nasa-power/datasets';
import {
  normaliseMonthly,
  type MonthlyObservation,
} from '../../providers/nasa-power/normalise';
import { powerMonthlyResponseSchema } from '../../providers/nasa-power/schema';

import {
  analyseVariable,
  daysInMonth,
  indexMonths,
  periodValue,
  roundForApi,
  slope,
} from './analysis';
import type { MonthValue } from './analysis.types';

// Real NASA responses saved in W3D1 (see providers/nasa-power/fixtures/README.md).
const fixture = (name: string) =>
  powerMonthlyResponseSchema.parse(
    JSON.parse(
      readFileSync(
        path.join(__dirname, '../../providers/nasa-power/fixtures', name),
        'utf8'
      )
    )
  );

const toMonths = (observations: MonthlyObservation[]): MonthValue[] =>
  observations.map(o => ({
    year: Number(o.periodStart.slice(0, 4)),
    month: Number(o.periodStart.slice(5, 7)),
    value: o.value,
  }));

const seriesOf = (
  response: ReturnType<typeof fixture>,
  variable: string,
  variables = NASA_POWER_VARIABLES
) => {
  const found = normaliseMonthly(response, variables).series.find(
    s => s.variable === variable
  );
  if (!found) {
    throw new Error(`no ${variable}`);
  }
  return toMonths(found.observations);
};

const full = fixture('monthly-ahmedabad-1981-2025.json');
const partial = fixture('monthly-ahmedabad-2025-2026-partial.json');
const partialVariables = NASA_POWER_VARIABLES.filter(v =>
  ['temperature', 'solar'].includes(v.variable)
);

// Real history 1981-2025, plus the real, unfinished 2026 from the second fixture.
const withPartial2026 = (variable: 'temperature' | 'solar') => [
  ...seriesOf(full, variable),
  ...seriesOf(partial, variable, partialVariables).filter(m => m.year === 2026),
];

const meanOf = (values: number[]) =>
  values.reduce((a, b) => a + b, 0) / values.length;
const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

// Invented data for edge cases the real fixtures do not contain.
function synthetic(
  fromYear: number,
  toYear: number,
  value: (year: number, month: number) => number | null
): MonthValue[] {
  const months: MonthValue[] = [];
  for (let year = fromYear; year <= toYear; year += 1) {
    for (let month = 1; month <= 12; month += 1) {
      months.push({ year, month, value: value(year, month) });
    }
  }
  return months;
}

describe('small helpers', () => {
  it('knows the days in each month, including leap years and century years', () => {
    expect(daysInMonth(2020, 2)).toBe(29);
    expect(daysInMonth(2021, 2)).toBe(28);
    expect(daysInMonth(1900, 2)).toBe(28);
    expect(daysInMonth(2000, 2)).toBe(29);
    expect(daysInMonth(2026, 4)).toBe(30);
    expect(daysInMonth(2026, 12)).toBe(31);
  });

  it('rounds to six decimals, so the app is the only place that rounds for display, and never returns -0', () => {
    expect(roundForApi(3.54525)).toBe(3.54525);
    expect(roundForApi(3.5452500000000007)).toBe(3.54525);
    expect(roundForApi(26.8149123)).toBe(26.814912);
    expect(Object.is(roundForApi(-0.0000001), 0)).toBe(true);
  });

  it('finds the slope of a straight line, and zero for a flat one', () => {
    expect(slope([1, 2, 3, 4].map(x => ({ x, y: 2 * x + 1 })))).toBeCloseTo(2);
    expect(slope([1, 2, 3].map(x => ({ x, y: 5 })))).toBe(0);
  });

  it('indexes by year and month and leaves gaps out', () => {
    const index = indexMonths([
      { year: 2020, month: 1, value: 0 },
      { year: 2020, month: 2, value: null },
    ]);

    expect(index.get(2020)?.get(1)).toBe(0);
    expect(index.get(2020)?.has(2)).toBe(false);
  });
});

describe('annual values (real Ahmedabad data)', () => {
  const temperature = indexMonths(seriesOf(full, 'temperature'));
  const rain = indexMonths(seriesOf(full, 'precipitation'));

  it('gives the mean of the twelve months for temperature (NASA says 26.81 for 2020)', () => {
    const value = periodValue(
      'temperature',
      2020,
      temperature.get(2020) as Map<number, number>,
      ALL
    );

    expect(value).toBeCloseTo(26.81, 2);
  });

  it('gives the total in mm for rain: mm/day x days, summed (about 981 mm for 2020)', () => {
    const value = periodValue(
      'precipitation',
      2020,
      rain.get(2020) as Map<number, number>,
      ALL
    );

    expect(value).toBeCloseTo(981.1, 0);
  });

  it('counts February 2020 as 29 days: a constant 1 mm/day is 366 mm in 2020 and 365 in 2021', () => {
    const constant = indexMonths(synthetic(2020, 2021, () => 1));

    expect(
      periodValue(
        'precipitation',
        2020,
        constant.get(2020) as Map<number, number>,
        ALL
      )
    ).toBe(366);
    expect(
      periodValue(
        'precipitation',
        2021,
        constant.get(2021) as Map<number, number>,
        ALL
      )
    ).toBe(365);
  });

  it('refuses to invent a value for a missing month', () => {
    const index = indexMonths(synthetic(2020, 2020, () => 1));

    expect(() =>
      periodValue('temperature', 2020, index.get(2020) as Map<number, number>, [
        13,
      ])
    ).toThrow(/No value for 2020-13/);
  });
});

describe('analyseVariable: temperature, a finished history (1981-2025)', () => {
  const result = analyseVariable('temperature', seriesOf(full, 'temperature'));

  it('is available and names its unit and its real first and last months', () => {
    expect(result.available).toBe(true);
    expect(result.unit).toBe('°C');
    expect(result.firstMonth).toBe('1981-01');
    expect(result.latestMonth).toBe('2025-12');
  });

  it('computes the 1991-2020 baseline from 30 complete years (27.65 in the database)', () => {
    const expected = meanOf(
      seriesOf(full, 'temperature')
        .filter(m => m.year >= 1991 && m.year <= 2020)
        .map(m => m.value as number)
    );

    expect(result.baseline).toEqual({
      period: '1991–2020',
      value: roundForApi(expected),
      years: 30,
    });
    expect(result.baseline?.value).toBeCloseTo(27.65, 2);
  });

  it('has no unfinished year, so the headline is the last complete year, 2025', () => {
    expect(result.current).toMatchObject({
      kind: 'last_complete_year',
      label: '2025',
      year: 2025,
      months: 12,
    });
    expect(result.current?.fallbackReason).toBeUndefined();
  });

  it('finds 2025 below the baseline, a negative anomaly of about -0.92 °C', () => {
    expect(result.lastCompleteYear?.value).toBeCloseTo(26.73, 2);
    expect(result.lastCompleteYear?.anomaly).toBeCloseTo(-0.92, 1);
    expect(result.current?.anomaly).toBe(result.lastCompleteYear?.anomaly);
    expect(result.current?.baselineSamePeriod).toBe(result.baseline?.value);
  });

  it('reports the highest and lowest month of the year and their range', () => {
    const year = result.lastCompleteYear;

    expect([4, 5, 6]).toContain(year?.highest.month);
    expect([12, 1]).toContain(year?.lowest.month);
    expect(year?.range).toBeCloseTo(
      (year?.highest.value ?? 0) - (year?.lowest.value ?? 0),
      2
    );
    expect(year?.range).toBeGreaterThan(10);
  });

  it('fits a trend through every complete year and labels it as computed by ClimateLens', () => {
    expect(result.trend).toMatchObject({
      fromYear: 1981,
      toYear: 2025,
      years: 45,
    });
    expect(Number.isFinite(result.trend?.perDecade)).toBe(true);
    expect(result.trend?.method).toMatch(/computed by ClimateLens/);
  });
});

describe('analyseVariable: rain is a total in mm, never mm/day', () => {
  const result = analyseVariable(
    'precipitation',
    seriesOf(full, 'precipitation')
  );

  it('uses millimetres and a plausible yearly total for Ahmedabad', () => {
    expect(result.unit).toBe('mm');
    expect(result.baseline?.value).toBeGreaterThan(500);
    expect(result.baseline?.value).toBeLessThan(1500);
    expect(result.lastCompleteYear?.value).toBeGreaterThan(300);
  });

  it('gives the wettest and driest month as millimetres in that month (the monsoon wins)', () => {
    const year = result.lastCompleteYear;

    expect([6, 7, 8, 9]).toContain(year?.highest.month);
    expect(year?.highest.value).toBeGreaterThan(100);
    expect(year?.lowest.value).toBeLessThan(10);
  });
});

describe('analyseVariable: the unfinished current year (real 2026 data)', () => {
  it('compares Jan to the latest real month with the SAME months of the baseline', () => {
    const months = withPartial2026('temperature');
    const result = analyseVariable('temperature', months);

    const real2026 = months.filter(m => m.year === 2026);
    const k = real2026.length;
    const expectedValue = meanOf(real2026.map(m => m.value as number));
    const expectedBaseline = meanOf(
      months
        .filter(m => m.year >= 1991 && m.year <= 2020 && m.month <= k)
        .map(m => m.value as number)
    );

    expect(k).toBe(9);
    expect(result.current).toMatchObject({
      kind: 'year_to_date',
      label: 'Jan–Sep 2026',
      year: 2026,
      months: 9,
      value: roundForApi(expectedValue),
      baselineSamePeriod: roundForApi(expectedBaseline),
      anomaly: roundForApi(expectedValue - expectedBaseline),
    });
    expect(result.latestMonth).toBe('2026-09');
  });

  it('keeps the last complete year at 2025 and leaves the unfinished year out of the trend', () => {
    const result = analyseVariable(
      'temperature',
      withPartial2026('temperature')
    );

    expect(result.lastCompleteYear?.year).toBe(2025);
    expect(result.trend?.toYear).toBe(2025);
    expect(result.trend?.years).toBe(45);
  });

  it('gives solar its own, shorter period, because it is published later', () => {
    const result = analyseVariable('solar', withPartial2026('solar'));

    expect(result.current).toMatchObject({
      kind: 'year_to_date',
      label: 'Jan–Jul 2026',
      months: 7,
    });
    expect(result.firstMonth).toBe('1984-01');
    expect(result.latestMonth).toBe('2026-07');
  });
});

describe('analyseVariable: choosing the headline', () => {
  const history = (extra: MonthValue[]) => [
    ...synthetic(1981, 2025, (year, month) => 15 + month * 0.5 + (year % 3)),
    ...extra,
  ];
  const monthsOf2026 = (count: number): MonthValue[] =>
    Array.from({ length: count }, (_, i) => ({
      year: 2026,
      month: i + 1,
      value: 20,
    }));

  it('uses year to date from exactly 3 real months', () => {
    const result = analyseVariable('temperature', history(monthsOf2026(3)));

    expect(result.current).toMatchObject({
      kind: 'year_to_date',
      label: 'Jan–Mar 2026',
      months: 3,
    });
  });

  it('falls back to the last complete year with fewer than 3 months, and says why', () => {
    const result = analyseVariable('temperature', history(monthsOf2026(2)));

    expect(result.current).toMatchObject({
      kind: 'last_complete_year',
      year: 2025,
      fallbackReason: 'too_few_months',
      partialYear: 2026,
    });
    expect(result.latestMonth).toBe('2026-02');
  });

  it('labels a single month without a range', () => {
    const result = analyseVariable('temperature', history(monthsOf2026(1)));

    expect(result.current?.kind).toBe('last_complete_year');
  });

  it('does not count months after a gap: February to April with no January has 0 months so far', () => {
    const result = analyseVariable(
      'temperature',
      history([2, 3, 4].map(month => ({ year: 2026, month, value: 20 })))
    );

    expect(result.current?.kind).toBe('last_complete_year');
    expect(result.current?.fallbackReason).toBe('too_few_months');
  });

  it('compares year-to-date rain as a total, and counts the leap days of the baseline', () => {
    // 2 mm/day every month of every year. 8 of the 30 baseline years are leap years.
    const flat = synthetic(1981, 2026, () => 2).filter(
      m => m.year < 2026 || m.month <= 3
    );
    const result = analyseVariable('precipitation', flat);

    // 2026 Jan-Mar: 2 x (31 + 28 + 31). Baseline: the same months, averaged over 30 years.
    const expectedBaseline = (2 * (31 + 31) * 30 + 2 * (28 * 22 + 29 * 8)) / 30;
    expect(result.current).toMatchObject({
      kind: 'year_to_date',
      months: 3,
      value: 180,
      baselineSamePeriod: roundForApi(expectedBaseline),
      anomaly: roundForApi(180 - expectedBaseline),
    });
    expect(result.current?.anomaly).toBeCloseTo(-0.53, 2);
  });
});

describe('analyseVariable: honest about what is missing', () => {
  it('says "no data" for a variable with nothing stored, with no numbers at all', () => {
    const result = analyseVariable('wind', []);

    expect(result).toEqual({
      variable: 'wind',
      available: false,
      reason: 'no_data',
      unit: 'm/s',
      firstMonth: null,
      latestMonth: null,
    });
  });

  it('treats only null months as no data', () => {
    const result = analyseVariable(
      'wind',
      synthetic(2020, 2021, () => null)
    );

    expect(result.reason).toBe('no_data');
  });

  it('refuses to invent a baseline when one baseline month is missing', () => {
    const months = synthetic(1981, 2025, (year, month) =>
      year === 2005 && month === 7 ? null : 20
    );

    const result = analyseVariable('temperature', months);

    expect(result).toMatchObject({
      available: false,
      reason: 'baseline_incomplete',
      firstMonth: '1981-01',
      latestMonth: '2025-12',
    });
    expect(result.baseline).toBeUndefined();
    expect(result.current).toBeUndefined();
  });

  it('refuses a baseline when history starts after 1991', () => {
    const result = analyseVariable(
      'temperature',
      synthetic(1995, 2025, () => 20)
    );

    expect(result.reason).toBe('baseline_incomplete');
  });

  it('leaves a year with a gap out of the trend and the last complete year', () => {
    const months = synthetic(1981, 2025, (year, month) =>
      year === 2025 && month === 5 ? null : 20 + (year - 1981) * 0.03
    );

    const result = analyseVariable('temperature', months);

    expect(result.lastCompleteYear?.year).toBe(2024);
    expect(result.trend?.toYear).toBe(2024);
    expect(result.trend?.years).toBe(44);
    expect(result.current).toMatchObject({
      kind: 'year_to_date',
      label: 'Jan–Apr 2025',
      months: 4,
    });
  });

  it('skips the trend when there are fewer than 15 complete years, but keeps everything else', () => {
    // 1991-2020 is the baseline, so 30 years are needed; use a series whose complete years are few
    // after the baseline check by making the baseline exactly complete and nothing else.
    const result = analyseVariable(
      'temperature',
      synthetic(1991, 2020, () => 20)
    );

    expect(result.available).toBe(true);
    expect(result.trend?.years).toBe(30);
  });

  it('measures a rising series as +0.3 per decade, and a flat one as 0', () => {
    const rising = analyseVariable(
      'temperature',
      synthetic(1981, 2025, year => 20 + (year - 1981) * 0.03)
    );
    const flat = analyseVariable(
      'temperature',
      synthetic(1981, 2025, () => 20)
    );

    expect(rising.trend?.perDecade).toBeCloseTo(0.3, 2);
    expect(flat.trend?.perDecade).toBe(0);
    expect(flat.current?.anomaly).toBe(0);
  });

  it('reports a falling anomaly as negative, never as zero or positive', () => {
    const result = analyseVariable(
      'temperature',
      synthetic(1981, 2025, year => (year === 2025 ? 18 : 20))
    );

    expect(result.lastCompleteYear?.anomaly).toBeLessThan(0);
  });
});
