import type { MonthlyObservation } from '../nasa-power/normalise';

import { ERA5_STORE_FROM_YEAR, type Era5Dataset } from './datasets';

const monthStart = (year: number, month: number) =>
  `${year}-${String(month).padStart(2, '0')}-01`;

// Four decimals are plenty for a monthly rain total or humidity; the rest is floating-point noise.
const storeDecimals = (value: number) => Math.round(value * 1e4) / 1e4;

// Days in a month, counted by Date (month is 1-12; day 0 of the next month is the last day of this one).
const daysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

// Turns one place's daily values into monthly values, from ERA5_STORE_FROM_YEAR on.
// A month needs every one of its days: a month with a missing day is a gap (null), never a partial sum.
// Like NASA POWER and GISTEMP, months before the first and after the last real value are dropped,
// because they are not published yet rather than missing.
export function monthlyObservations(
  dataset: Pick<Era5Dataset, 'aggregate'>,
  time: string[],
  values: (number | null)[]
): MonthlyObservation[] {
  const byMonth = new Map<
    string,
    { year: number; month: number; days: (number | null)[] }
  >();
  time.forEach((day, index) => {
    const year = Number(day.slice(0, 4));
    if (year < ERA5_STORE_FROM_YEAR) {
      return;
    }
    const month = Number(day.slice(5, 7));
    const key = monthStart(year, month);
    const entry = byMonth.get(key) ?? { year, month, days: [] };
    entry.days.push(values[index]);
    byMonth.set(key, entry);
  });

  const months: MonthlyObservation[] = [...byMonth.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([periodStart, { year, month, days }]) => {
      const complete =
        days.length === daysInMonth(year, month) &&
        days.every((day): day is number => day !== null);
      if (!complete) {
        return { periodStart, value: null };
      }
      const total = days.reduce<number>((sum, day) => sum + day, 0);
      const value = dataset.aggregate === 'sum' ? total : total / days.length;
      return { periodStart, value: storeDecimals(value) };
    });

  const first = months.findIndex(month => month.value !== null);
  if (first === -1) {
    return [];
  }
  let last = months.length - 1;
  while (months[last].value === null) {
    last -= 1;
  }
  return months.slice(first, last + 1);
}
