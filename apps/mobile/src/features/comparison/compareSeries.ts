import type { SeriesPoint } from '../climate/types';

import type { CompareRow } from './types';

// The chart draws one series per place, so the shared rows are split into two series of points.
// A year without a value is a gap, so the line breaks there instead of dropping to zero.
export function toSeriesPoints(
  rows: CompareRow[],
  side: 'a' | 'b'
): SeriesPoint[] {
  return rows.map(row => {
    const value = row[side];
    return {
      period: row.period,
      value,
      status: value === null ? 'missing' : 'ok',
      monthsWithData: value === null ? 0 : 12,
      completeness: value === null ? 0 : 100,
    };
  });
}
