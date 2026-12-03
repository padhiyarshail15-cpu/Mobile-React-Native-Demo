import type { ClimateVariable } from '../../providers/nasa-power/datasets';

import { analyseVariable } from './analysis';
import type { MonthValue } from './analysis.types';
import { buildTimeseries } from './timeseries';

const location = {
  id: 1,
  name: 'Ahmedabad',
  level: 'city' as const,
  representativeNote: null,
  lat: 23.02,
  lon: 72.57,
};

// Every month from fromYear to toYear with the same value. Gaps are added by the tests.
function monthsFrom(
  fromYear: number,
  toYear: number,
  value: (year: number, month: number) => number | null
): MonthValue[] {
  const list: MonthValue[] = [];
  for (let year = fromYear; year <= toYear; year += 1) {
    for (let month = 1; month <= 12; month += 1) {
      list.push({ year, month, value: value(year, month) });
    }
  }
  return list;
}

const baselineMonths = (value = 20) => monthsFrom(1991, 2020, () => value);

function build(
  overrides: Partial<Parameters<typeof buildTimeseries>[0]> & {
    variable?: ClimateVariable;
  } = {}
) {
  return buildTimeseries({
    location,
    variable: 'temperature',
    granularity: 'year',
    from: 2024,
    to: 2024,
    months: baselineMonths(),
    dataset: undefined,
    retrieval: undefined,
    ...overrides,
  });
}

describe('buildTimeseries', () => {
  it('gives a whole year its mean, with status ok and full completeness', () => {
    const months = [
      ...baselineMonths(),
      ...monthsFrom(2024, 2024, (_y, month) => (month <= 6 ? 10 : 20)),
    ];

    const series = build({ months });

    expect(series.points).toEqual([
      {
        period: '2024',
        value: 15,
        status: 'ok',
        monthsWithData: 12,
        completeness: 100,
      },
    ]);
  });

  it('gives a part year no value (status partial), so it never looks like an annual mean', () => {
    const months = [
      ...baselineMonths(),
      ...monthsFrom(2024, 2024, (_y, month) => (month <= 10 ? 30 : null)),
    ];

    const series = build({ months });

    expect(series.points[0]).toEqual({
      period: '2024',
      value: null,
      status: 'partial',
      monthsWithData: 10,
      completeness: 83,
    });
    expect(series.stats).toBeNull();
  });

  it('marks a year with no real months as missing', () => {
    const series = build({ months: baselineMonths() });

    expect(series.points[0]).toEqual({
      period: '2024',
      value: null,
      status: 'missing',
      monthsWithData: 0,
      completeness: 0,
    });
  });

  it('computes precipitation as a monthly total (mm/day x days), not a mean per day', () => {
    const months = [
      ...monthsFrom(1991, 2020, () => 2),
      // January 2024 has 31 days, so 2 mm/day is 62 mm.
      { year: 2024, month: 1, value: 2 },
    ];

    const series = buildTimeseries({
      location,
      variable: 'precipitation',
      granularity: 'month',
      from: 2024,
      to: 2024,
      months,
      dataset: undefined,
      retrieval: undefined,
    });

    expect(series.unit).toBe('mm');
    expect(series.points[0]).toEqual({
      period: '2024-01',
      value: 62,
      status: 'ok',
      monthsWithData: 1,
      completeness: 100,
    });
  });

  it('marks a missing month as a gap with a null value', () => {
    const series = buildTimeseries({
      location,
      variable: 'temperature',
      granularity: 'month',
      from: 2024,
      to: 2024,
      months: [...baselineMonths(), { year: 2024, month: 1, value: 18 }],
      dataset: undefined,
      retrieval: undefined,
    });

    expect(series.points).toHaveLength(12);
    expect(series.points[0]).toMatchObject({ period: '2024-01', value: 18 });
    expect(series.points[1]).toEqual({
      period: '2024-02',
      value: null,
      status: 'missing',
      monthsWithData: 0,
      completeness: 0,
    });
  });

  it('takes min, max and range only from points that have a value', () => {
    const months = [
      ...baselineMonths(),
      ...monthsFrom(2022, 2022, () => 18),
      ...monthsFrom(2023, 2023, () => 25),
      // 2024 is partial and very high. It must not become the maximum.
      ...monthsFrom(2024, 2024, (_y, month) => (month <= 3 ? 40 : null)),
    ];

    const series = build({ from: 2022, to: 2024, months });

    expect(series.stats).toEqual({
      min: { period: '2022', value: 18 },
      max: { period: '2023', value: 25 },
      range: 7,
    });
  });

  it('uses the same baseline as the summary (analyseVariable)', () => {
    const months = [...baselineMonths(), ...monthsFrom(2024, 2024, () => 21)];

    const series = build({ months });

    expect(series.baseline).toEqual({
      ...analyseVariable('temperature', months).baseline,
      monthly: null,
    });
    expect(series.baseline).toEqual({
      period: '1991–2020',
      value: 20,
      years: 30,
      monthly: null,
    });
  });

  describe('monthly baseline', () => {
    // January is 10 and July is 30 in every baseline year; the other months are 20.
    const seasonal = monthsFrom(1991, 2020, (_year, month) =>
      month === 1 ? 10 : month === 7 ? 30 : 20
    );

    it('gives each calendar month its own 1991-2020 mean on monthly series', () => {
      const series = build({
        granularity: 'month',
        months: seasonal,
      });

      expect(series.baseline?.monthly).toHaveLength(12);
      expect(series.baseline?.monthly?.[0]).toEqual({ month: 1, value: 10 });
      expect(series.baseline?.monthly?.[6]).toEqual({ month: 7, value: 30 });
      expect(series.baseline?.monthly?.[1]).toEqual({ month: 2, value: 20 });
      // The annual baseline is unchanged: (10 + 30 + 10 x 20) / 12.
      expect(series.baseline?.value).toBeCloseTo(20, 6);
    });

    it('averages a month across the years, not within one', () => {
      const months = monthsFrom(1991, 2020, (year, month) =>
        month === 3 ? (year <= 2005 ? 10 : 20) : 15
      );

      const series = build({ granularity: 'month', months });

      expect(series.baseline?.monthly?.[2]).toEqual({ month: 3, value: 15 });
    });

    it('is null on yearly series', () => {
      const series = build({ granularity: 'year', months: seasonal });

      expect(series.baseline?.monthly).toBeNull();
    });

    it('turns mm/day into a monthly total for precipitation', () => {
      // 1 mm/day every month: February is 28 or 29 days, so its mean is a little over 28.
      const months = monthsFrom(1991, 2020, () => 1);

      const series = build({
        variable: 'precipitation',
        granularity: 'month',
        months,
      });

      expect(series.baseline?.monthly?.[0].value).toBe(31);
      expect(series.baseline?.monthly?.[3].value).toBe(30);
      // 1991-2020 has 8 leap years: (22 x 28 + 8 x 29) / 30.
      expect(series.baseline?.monthly?.[1].value).toBeCloseTo(28.266667, 6);
    });

    it('has no baseline at all when a baseline year is incomplete', () => {
      const months = seasonal.filter(
        row => !(row.year === 2000 && row.month === 5)
      );

      const series = build({ granularity: 'month', months });

      expect(series.baseline).toBeNull();
    });
  });

  it('gives no baseline when the 1991-2020 years are missing', () => {
    const series = build({ months: monthsFrom(2024, 2024, () => 21) });

    expect(series.baseline).toBeNull();
  });

  it('reports the first and last real months inside the requested range as provenance', () => {
    const months = [
      ...baselineMonths(),
      { year: 2023, month: 12, value: 19 },
      { year: 2024, month: 3, value: 22 },
      { year: 2024, month: 5, value: 23 },
    ];
    const dataset = {
      id: 1,
      name: 'Temperature at 2 Meters',
      variable: 'temperature' as const,
      unit: 'C',
      dataType: 'reanalysis',
      spatialResolution: '0.5° latitude × 0.625° longitude grid cell',
      sourceUrl: 'https://power.larc.nasa.gov/',
      licence: 'No restrictions',
      attribution: 'NASA POWER',
      limitations: ['Reanalysis'],
    };

    const series = build({ from: 2024, to: 2024, months, dataset });

    expect(series.provenance).toMatchObject({
      sourceName: 'NASA POWER',
      periodStart: '2024-03',
      periodEnd: '2024-05',
      baseline: '1991–2020',
    });
  });
});
