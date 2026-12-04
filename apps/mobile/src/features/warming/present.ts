import { formatAnomaly } from '~/features/climate/format';

import type { ClimateWarming, WarmingUnavailableReason } from './types';

// How big a change is, for its colour: under +0.5 amber, under +1.5 orange, from +1.5 red; cooling blue.
export type WarmingBand = 'cooling' | 'slight' | 'moderate' | 'high';

export interface WarmingDisplay {
  // "≈24.4" and "25.3" (no unit); null when there is no NASA POWER temperature.
  baselineValue: string | null;
  recentValue: string | null;
  baselineLabel: string;
  recentLabel: string;
  // "+0.9 °C", "−0.3 °C", "0.0 °C".
  change: string;
  direction: 'up' | 'down' | 'flat';
  band: WarmingBand;
  caption: string;
  accessibilityLabel: string;
}

const round1 = (value: number) => {
  const rounded = Math.round(value * 10) / 10;
  return rounded === 0 ? 0 : rounded;
};

export function warmingBand(change: number): WarmingBand {
  const rounded = round1(change);
  if (rounded < 0) return 'cooling';
  if (rounded < 0.5) return 'slight';
  if (rounded < 1.5) return 'moderate';
  return 'high';
}

// Each shown number is rounded once. The earlier temperature is the rounded recent temperature minus the
// rounded change, so the card always adds up (25.3 − 0.9 = 24.4) even when the unrounded values would
// round the other way.
export function presentWarming(warming: ClimateWarming): WarmingDisplay | null {
  const { available, change, baseline, recent } = warming;
  if (!available || change === null || !baseline || !recent) {
    return null;
  }

  const changeRounded = round1(change);
  const recentRounded = recent.value === null ? null : round1(recent.value);
  const baselineRounded =
    recentRounded === null ? null : round1(recentRounded - changeRounded);

  let direction: WarmingDisplay['direction'] = 'flat';
  if (changeRounded > 0) direction = 'up';
  else if (changeRounded < 0) direction = 'down';

  const caption = {
    up: 'Increase in average temperature',
    down: 'Decrease in average temperature',
    flat: 'No change in average temperature',
  }[direction];

  const changeText = formatAnomaly(changeRounded);
  const amount = formatAnomaly(Math.abs(changeRounded)).replace('+', '');
  const changeWords = {
    up: `an increase of ${amount}`,
    down: `a decrease of ${amount}`,
    flat: 'no change',
  }[direction];
  const accessibilityLabel =
    recentRounded === null || baselineRounded === null
      ? `Average temperature in ${recent.label} compared with ${baseline.label}: ${changeWords}.`
      : `Average temperature about ${baselineRounded.toFixed(1)} °C in ${
          baseline.label
        } and ${recentRounded.toFixed(1)} °C in ${
          recent.label
        }: ${changeWords}.`;

  return {
    baselineValue:
      baselineRounded === null ? null : `≈${baselineRounded.toFixed(1)}`,
    recentValue: recentRounded === null ? null : recentRounded.toFixed(1),
    baselineLabel: baseline.label,
    recentLabel: recent.label,
    change: changeText,
    direction,
    band: warmingBand(changeRounded),
    caption,
    accessibilityLabel,
  };
}

export function warmingUnavailableMessage(
  reason: WarmingUnavailableReason | undefined
): string {
  switch (reason) {
    case 'baseline_incomplete':
      return 'There are not enough 1951–1980 records near this place to compare.';
    case 'recent_incomplete':
      return 'There are not enough recent years of records near this place yet.';
    default:
      return 'Long-term records for this place are not loaded yet.';
  }
}
