import {
  COMPARE_CHIPS,
  DEFAULT_COMPARE_CHIP,
  compareRange,
} from '../src/features/comparison/comparePeriod';
import { toSeriesPoints } from '../src/features/comparison/compareSeries';
import type { CompareRow } from '../src/features/comparison/types';

describe('compareRange', () => {
  it('ends at the current year', () => {
    expect(compareRange('5Y', 2026)).toEqual({ from: 2022, to: 2026 });
    expect(compareRange('10Y', 2026)).toEqual({ from: 2017, to: 2026 });
  });

  it('starts All at the first NASA POWER year', () => {
    expect(compareRange('All', 2026)).toEqual({ from: 1981, to: 2026 });
  });

  it('never starts before the data does', () => {
    expect(compareRange('10Y', 1985)).toEqual({ from: 1981, to: 1985 });
  });

  it('offers 5Y, 10Y and All, defaulting to ten years', () => {
    expect(COMPARE_CHIPS).toEqual(['5Y', '10Y', 'All']);
    expect(DEFAULT_COMPARE_CHIP).toBe('10Y');
  });
});

describe('toSeriesPoints', () => {
  const rows: CompareRow[] = [
    { period: '2024', a: 27.4, b: 27.2, difference: -0.2 },
    { period: '2025', a: 26.7, b: null, difference: null },
    { period: '2026', a: null, b: null, difference: null },
  ];

  it("splits the rows into one series per place, in the rows' order", () => {
    expect(toSeriesPoints(rows, 'a').map(p => [p.period, p.value])).toEqual([
      ['2024', 27.4],
      ['2025', 26.7],
      ['2026', null],
    ]);
    expect(toSeriesPoints(rows, 'b').map(p => [p.period, p.value])).toEqual([
      ['2024', 27.2],
      ['2025', null],
      ['2026', null],
    ]);
  });

  it('marks a missing value as a gap', () => {
    const [first, second] = toSeriesPoints(rows, 'b');

    expect(first.status).toBe('ok');
    expect(second).toMatchObject({
      value: null,
      status: 'missing',
      monthsWithData: 0,
    });
  });
});
