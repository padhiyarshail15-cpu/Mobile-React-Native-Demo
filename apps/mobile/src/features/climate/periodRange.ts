import type { Granularity } from './types';

export const FIRST_YEAR = 1981;

export const PERIOD_CHIPS = ['1Y', '5Y', '10Y', 'All', 'Custom'] as const;
export type PeriodChip = (typeof PERIOD_CHIPS)[number];

export interface PeriodSelection {
  chip: PeriodChip;
  customFrom: string;
  customTo: string;
}

export const DEFAULT_PERIOD: PeriodSelection = {
  chip: '10Y',
  customFrom: '',
  customTo: '',
};

export interface PeriodRange {
  from: number;
  to: number;
  granularity: Granularity;
}

export type PeriodResult =
  | { ok: true; range: PeriodRange }
  | { ok: false; message: string };

// 1Y is the monthly view; every other chip is a yearly range.
export function isMonthly(selection: PeriodSelection): boolean {
  return selection.chip === '1Y';
}

// Yearly ranges end at the current calendar year, so a partial year shows as a gap.
// The monthly view asks for last year and this year, and the chart keeps the latest 12 months.
export function resolvePeriod(
  selection: PeriodSelection,
  currentYear: number
): PeriodResult {
  switch (selection.chip) {
    case '1Y':
      return ok(currentYear - 1, currentYear, 'month');
    case '5Y':
      return ok(currentYear - 4, currentYear, 'year');
    case '10Y':
      return ok(currentYear - 9, currentYear, 'year');
    case 'All':
      return ok(FIRST_YEAR, currentYear, 'year');
    case 'Custom':
      return resolveCustom(selection, currentYear);
  }
}

function resolveCustom(
  { customFrom, customTo }: PeriodSelection,
  currentYear: number
): PeriodResult {
  const from = parseYear(customFrom);
  const to = parseYear(customTo);

  if (from === null || to === null) {
    return { ok: false, message: 'Enter a From and To year.' };
  }
  if (from < FIRST_YEAR || to > currentYear) {
    return {
      ok: false,
      message: `Years must be between ${FIRST_YEAR} and ${currentYear}.`,
    };
  }
  if (from > to) {
    return { ok: false, message: 'From must be on or before To.' };
  }
  return ok(from, to, 'year');
}

function parseYear(text: string): number | null {
  const trimmed = text.trim();
  return /^\d{4}$/.test(trimmed) ? Number(trimmed) : null;
}

function ok(from: number, to: number, granularity: Granularity): PeriodResult {
  return { ok: true, range: { from, to, granularity } };
}
