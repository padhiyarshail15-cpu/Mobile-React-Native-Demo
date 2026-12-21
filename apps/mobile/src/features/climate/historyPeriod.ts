// The History tab's year ranges. Ranges are whole years, end at the last full calendar year (the current
// year is not finished) and start no earlier than 1951, the first year of the 1951–1980 baseline.

export const HISTORY_FIRST_YEAR = 1951;

export const HISTORY_CHIPS = ['5Y', '10Y', 'All', 'Custom'] as const;
export type HistoryChip = (typeof HISTORY_CHIPS)[number];

export interface HistoryPeriodSelection {
  chip: HistoryChip;
  customFrom: string;
  customTo: string;
}

export const DEFAULT_HISTORY_PERIOD: HistoryPeriodSelection = {
  chip: '10Y',
  customFrom: '',
  customTo: '',
};

export interface HistoryRange {
  from: number;
  to: number;
}

export type HistoryRangeResult =
  | { ok: true; range: HistoryRange }
  | { ok: false; message: string };

export function lastFullYear(currentYear: number): number {
  return currentYear - 1;
}

export function resolveHistoryRange(
  selection: HistoryPeriodSelection,
  currentYear: number
): HistoryRangeResult {
  const to = lastFullYear(currentYear);
  switch (selection.chip) {
    case '5Y':
      return ok(to - 4, to);
    case '10Y':
      return ok(to - 9, to);
    case 'All':
      return ok(HISTORY_FIRST_YEAR, to);
    case 'Custom':
      return resolveCustom(selection, to);
  }
}

// The range the Overview tab and the share text always use: the default chip.
export function defaultHistoryRange(currentYear: number): HistoryRange {
  const result = resolveHistoryRange(DEFAULT_HISTORY_PERIOD, currentYear);
  return result.ok
    ? result.range
    : { from: HISTORY_FIRST_YEAR, to: lastFullYear(currentYear) };
}

function resolveCustom(
  { customFrom, customTo }: HistoryPeriodSelection,
  to: number
): HistoryRangeResult {
  const from = parseYear(customFrom);
  const until = parseYear(customTo);
  if (from === null || until === null) {
    return { ok: false, message: 'Enter a From and To year.' };
  }
  if (from < HISTORY_FIRST_YEAR || until > to) {
    return {
      ok: false,
      message: `Years must be between ${HISTORY_FIRST_YEAR} and ${to}.`,
    };
  }
  if (from > until) {
    return { ok: false, message: 'From must be on or before To.' };
  }
  return ok(from, until);
}

function parseYear(text: string): number | null {
  const trimmed = text.trim();
  return /^\d{4}$/.test(trimmed) ? Number(trimmed) : null;
}

function ok(from: number, to: number): HistoryRangeResult {
  return { ok: true, range: { from, to } };
}
