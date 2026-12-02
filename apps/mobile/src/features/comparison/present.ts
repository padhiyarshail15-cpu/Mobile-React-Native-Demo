import { colors } from '@repo/ui';

// The two places get fixed colours so a place keeps its colour whatever variable is shown.
// Green and blue stay apart for most colour-vision types, and the place slots name each colour.
export const PLACE_COLORS = {
  first: colors.primary,
  second: colors.accent,
} as const;

// A difference between two relative humidities is in percentage points, not percent.
export function anomalyUnit(unit: string): string {
  return unit === '%' ? 'points' : unit;
}
