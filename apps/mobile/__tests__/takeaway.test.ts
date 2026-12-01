import { takeawayLines } from '../src/features/climate/takeaway';
import type { SeriesPoint } from '../src/features/climate/types';

function point(period: string, value: number | null): SeriesPoint {
  return {
    period,
    value,
    status: value === null ? 'missing' : 'ok',
    monthsWithData: value === null ? 0 : 12,
    completeness: value === null ? 0 : 100,
  };
}

const BASE = {
  unit: '°C',
  decimals: 1,
  anomalyDecimals: 1,
};

describe('takeawayLines', () => {
  it('says so when no point has a value', () => {
    expect(
      takeawayLines({
        ...BASE,
        points: [point('2024', null), point('2025', null)],
        granularity: 'year',
        baseline: { period: '1991–2020', value: 27.6 },
      })
    ).toEqual(['No data in this range.']);
  });

  it('names the highest and lowest yearly values', () => {
    const lines = takeawayLines({
      ...BASE,
      points: [point('2022', 27.5), point('2023', 28.9), point('2024', 26.8)],
      granularity: 'year',
      baseline: null,
    });
    expect(lines).toEqual(['Highest 2023: 28.9 °C. Lowest 2024: 26.8 °C.']);
  });

  it('adds the latest year against the baseline for yearly charts', () => {
    const lines = takeawayLines({
      ...BASE,
      points: [point('2024', 27.0), point('2025', 28.4)],
      granularity: 'year',
      baseline: { period: '1991–2020', value: 27.6 },
    });
    expect(lines).toHaveLength(2);
    expect(lines[1]).toBe('Latest 2025 is +0.8 °C vs 1991–2020.');
  });

  it('leaves out the baseline line for monthly charts', () => {
    const lines = takeawayLines({
      ...BASE,
      points: [point('2025-01', 24.1), point('2025-02', 26.3)],
      granularity: 'month',
      baseline: { period: '1991–2020', value: 27.6 },
    });
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^Highest Feb 2025/);
  });

  it('skips missing points when finding extremes', () => {
    const lines = takeawayLines({
      ...BASE,
      points: [point('2023', null), point('2024', 26.0), point('2025', null)],
      granularity: 'year',
      baseline: null,
    });
    expect(lines).toEqual(['Highest 2024: 26.0 °C. Lowest 2024: 26.0 °C.']);
  });
});
