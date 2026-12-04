import type { MonthlyObservation } from '../nasa-power/normalise';

import { GISTEMP_STORE_FROM_YEAR } from './datasets';
import type { AnomalyGrid } from './grid';

export interface GistempPointSeries {
  // The centre of the grid cell the values belong to.
  cell: { lat: number; lon: number };
  observations: MonthlyObservation[];
  // First and last month with a REAL value (YYYY-MM-DD), or null when there is none.
  firstMonth: string | null;
  latestMonth: string | null;
}

const periodStart = (year: number, month: number) =>
  `${year}-${String(month).padStart(2, '0')}-01`;

// The monthly anomalies of the grid cell nearest to a place, from `fromYear` on.
// Same rules as NASA POWER: months before the first and after the last real value are dropped
// (they are not published yet, not gaps); a gap in between stays as a null row.
export function pointSeries(
  grid: AnomalyGrid,
  point: { lat: number; lon: number },
  fromYear: number = GISTEMP_STORE_FROM_YEAR
): GistempPointSeries {
  const cell = grid.nearestCell(point.lat, point.lon);
  const values = grid.series(cell);

  const rows = grid.months
    .map((month, index) => ({
      periodStart: periodStart(month.year, month.month),
      year: month.year,
      value: values[index],
    }))
    .filter(row => row.year >= fromYear);

  const first = rows.findIndex(row => row.value !== null);
  if (first === -1) {
    return {
      cell: { lat: cell.lat, lon: cell.lon },
      observations: [],
      firstMonth: null,
      latestMonth: null,
    };
  }
  let last = rows.length - 1;
  while (rows[last].value === null) {
    last -= 1;
  }

  const observations = rows
    .slice(first, last + 1)
    .map(row => ({ periodStart: row.periodStart, value: row.value }));
  return {
    cell: { lat: cell.lat, lon: cell.lon },
    observations,
    firstMonth: observations[0].periodStart,
    latestMonth: observations[observations.length - 1].periodStart,
  };
}
