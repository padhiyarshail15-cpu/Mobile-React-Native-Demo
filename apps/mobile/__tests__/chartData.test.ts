import {
  AXIS_LABEL_EVERY,
  toChartData,
} from '../src/features/climate/chartData';
import type { SeriesPoint } from '../src/features/climate/types';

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

describe('toChartData', () => {
  it('keeps the value and period of a complete year', () => {
    const [item] = toChartData(yearly(1, () => 27.5));

    expect(item).toMatchObject({
      value: 27.5,
      label: '1981',
      hideDataPoint: false,
    });
  });

  it('turns a gap into an undefined value, so the line breaks there', () => {
    const [item] = toChartData(yearly(1, () => null));

    expect(item.value).toBeUndefined();
    expect(item.hideDataPoint).toBe(true);
  });

  it(`labels every ${AXIS_LABEL_EVERY}th year only`, () => {
    const items = toChartData(yearly(12, () => 1));

    expect(items.map(item => item.label)).toEqual([
      '1981',
      '',
      '',
      '',
      '',
      '1986',
      '',
      '',
      '',
      '',
      '1991',
      '',
    ]);
  });
});
