import {
  baselineLine,
  chartTopValue,
  toChartData,
  trailingMonths,
  yAxisScale,
} from '../src/features/climate/chartData';
import type { SeriesPoint } from '../src/features/climate/types';

// 280px of plot over 44 steps: five yearly steps (31px) clear the 30px label gap, four do not.
const YEARLY_SPACING = 6.25;

function yearly(count: number, valueFor: (index: number) => number | null) {
  return Array.from({ length: count }, (_, index): SeriesPoint => {
    const value = valueFor(index);
    return {
      period: String(1981 + index),
      value,
      status: value === null ? 'missing' : 'ok',
      monthsWithData: value === null ? 0 : 12,
      completeness: value === null ? 0 : 100,
    };
  });
}

function monthly(count: number, startYear: number) {
  return Array.from({ length: count }, (_, index): SeriesPoint => {
    const year = startYear + Math.floor(index / 12);
    const month = String((index % 12) + 1).padStart(2, '0');
    return {
      period: `${year}-${month}`,
      value: 1,
      status: 'ok',
      monthsWithData: 1,
      completeness: 100,
    };
  });
}

describe('toChartData', () => {
  it('keeps the value and period of a complete year', () => {
    const [item] = toChartData(
      yearly(1, () => 27.5),
      'year',
      YEARLY_SPACING
    );

    expect(item).toMatchObject({
      value: 27.5,
      label: '1981',
      hideDataPoint: false,
    });
  });

  it('turns a gap into an undefined value, so the line breaks there', () => {
    const [item] = toChartData(
      yearly(1, () => null),
      'year',
      YEARLY_SPACING
    );

    expect(item.value).toBeUndefined();
    expect(item.hideDataPoint).toBe(true);
  });

  it('keeps yearly labels apart, counting the first one from the left edge', () => {
    const items = toChartData(
      yearly(12, () => 1),
      'year',
      YEARLY_SPACING
    );

    // 1986 would sit on top of 1981 (which is drawn flush left), so the next label is 1989.
    expect(items.map(item => item.label)).toEqual([
      '1981',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '1989',
      '',
      '',
      '',
    ]);
  });

  it('labels monthly points with the month name', () => {
    // 28px per step is just under the 30px gap, so every second month is labelled.
    const items = toChartData(monthly(12, 2025), 'month', 28);

    expect(items.map(item => item.label)).toEqual([
      'Jan',
      '',
      'Mar',
      '',
      'May',
      '',
      'Jul',
      '',
      'Sep',
      '',
      'Nov',
      '',
    ]);
  });

  it('labels a month only when it clears its neighbours', () => {
    // 31px steps: February would touch January (flush left) and December would touch November.
    const items = toChartData(monthly(12, 2025), 'month', 31);

    expect(items.map(item => item.label)).toEqual([
      'Jan',
      '',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      '',
    ]);
  });
});

describe('trailingMonths', () => {
  function withValues(values: (number | null)[]) {
    return monthly(values.length, 2025).map((point, index) => ({
      ...point,
      value: values[index],
    }));
  }

  it('ends at the newest month with a value and keeps 12 months', () => {
    // 2025-01 … 2026-12, but 2026-11 and 2026-12 have no data yet.
    const values = Array.from({ length: 24 }, (_, i) => (i < 22 ? i : null));
    const shown = trailingMonths(withValues(values), 12);

    expect(shown).toHaveLength(12);
    expect(shown[0].period).toBe('2025-11');
    expect(shown[11].period).toBe('2026-10');
  });

  it('includes the current month when its data is there', () => {
    const shown = trailingMonths(withValues(Array(24).fill(1)), 12);

    expect(shown[0].period).toBe('2026-01');
    expect(shown[11].period).toBe('2026-12');
  });

  it('keeps a gap inside the window', () => {
    const values: (number | null)[] = Array(24).fill(1);
    values[18] = null;
    const shown = trailingMonths(withValues(values), 12);

    expect(shown.filter(point => point.value === null)).toHaveLength(1);
  });

  it('returns what it has when there are fewer months than asked for', () => {
    expect(trailingMonths(withValues([1, 2, 3]), 12)).toHaveLength(3);
  });

  it('falls back to the last months when nothing has a value', () => {
    const shown = trailingMonths(withValues(Array(24).fill(null)), 12);

    expect(shown).toHaveLength(12);
    expect(shown[11].period).toBe('2026-12');
  });
});

describe('baselineLine', () => {
  const baseline = {
    period: '1991–2020',
    value: 20,
    years: 30,
    monthly: Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      value: 10 + i,
    })),
  };

  it('is one flat value on yearly charts', () => {
    expect(
      baselineLine(
        yearly(3, () => 1),
        'year',
        baseline
      )
    ).toBe(20);
  });

  it('gives each monthly point its own calendar month, across a year boundary', () => {
    const points = monthly(24, 2025).slice(10, 14); // Nov, Dec, Jan, Feb

    expect(baselineLine(points, 'month', baseline)).toEqual([20, 21, 10, 11]);
  });

  it('is null when there is no baseline or no monthly values', () => {
    expect(baselineLine(monthly(12, 2025), 'month', null)).toBeNull();
    expect(
      baselineLine(monthly(12, 2025), 'month', { ...baseline, monthly: null })
    ).toBeNull();
  });
});

describe('yAxisScale with a per-month baseline', () => {
  it('fits the whole baseline curve, not just one value', () => {
    // Data 25-26, but the baseline swings from 20 to 35 over the year.
    const { offset, top } = yAxisScale([25, 26], [20, 28, 35], false);

    expect(offset).toBeLessThanOrEqual(20);
    expect(top).toBeGreaterThanOrEqual(35);
  });

  it('keeps the whole curve under the top on a zero-based axis', () => {
    expect(chartTopValue([1, 2], [1, 273])).toBeCloseTo(300.3);
  });
});

describe('yAxisScale', () => {
  it('starts amounts at zero', () => {
    expect(yAxisScale([500, 510], 730, true)).toEqual({
      offset: 0,
      top: chartTopValue([500, 510], 730),
      decimals: undefined,
    });
  });

  it('zooms to the data and the baseline, on round numbers', () => {
    expect(yAxisScale([27.9, 28.1, null, null, 28.4], 27.65, false)).toEqual({
      offset: 27.5,
      top: 29.5,
      decimals: 1,
    });
  });

  it('gives a flat series some height', () => {
    expect(yAxisScale([5, 5], null, false)).toEqual({
      offset: 4.5,
      top: 6.5,
      decimals: 1,
    });
  });

  it('uses whole numbers when the range is wide', () => {
    expect(yAxisScale([40, 62], 50, false)).toMatchObject({
      offset: 30,
      top: 70,
      decimals: 0,
    });
  });

  it('always contains every value and the baseline', () => {
    const cases: [number[], number | null][] = [
      [[26.7, 29.1], 27.65],
      [[3.2, 3.9], 3.55],
      [[44, 52], null],
      [[18.04, 18.06], 18.05],
    ];
    cases.forEach(([values, baseline]) => {
      const { offset, top } = yAxisScale(values, baseline, false);
      const all = baseline === null ? values : [...values, baseline];

      expect(offset).toBeLessThanOrEqual(Math.min(...all));
      expect(top).toBeGreaterThanOrEqual(Math.max(...all));
    });
  });

  it('has no top when there is nothing to plot', () => {
    expect(yAxisScale([null], null, false).top).toBeUndefined();
  });
});

describe('chartTopValue', () => {
  it('leaves headroom above the highest data value', () => {
    expect(chartTopValue([27.9, 28.4, null], null)).toBeCloseTo(31.24);
  });

  it('includes the baseline when it is higher than every data value', () => {
    expect(chartTopValue([500, 510], 730)).toBeCloseTo(803);
  });

  it('returns undefined when there is nothing to plot', () => {
    expect(chartTopValue([null, null], null)).toBeUndefined();
  });
});
