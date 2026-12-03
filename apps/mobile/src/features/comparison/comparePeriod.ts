import { FIRST_YEAR } from '../climate/periodRange';

export const COMPARE_CHIPS = ['5Y', '10Y', 'All'] as const;
export type CompareChip = (typeof COMPARE_CHIPS)[number];

export const DEFAULT_COMPARE_CHIP: CompareChip = '10Y';

const YEARS_BY_CHIP = { '5Y': 5, '10Y': 10 } as const;

// Ranges end at the current year, which is normally only partly in, so it shows as a gap.
export function compareRange(
  chip: CompareChip,
  currentYear: number
): { from: number; to: number } {
  if (chip === 'All') {
    return { from: FIRST_YEAR, to: currentYear };
  }
  return {
    from: Math.max(currentYear - YEARS_BY_CHIP[chip] + 1, FIRST_YEAR),
    to: currentYear,
  };
}
