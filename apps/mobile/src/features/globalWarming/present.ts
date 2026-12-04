import { warmingBand, type WarmingBand } from '~/features/warming/present';

import type { GlobalWarming } from './types';

export interface GlobalWarmingDisplay {
  // "+1.38 °C" (two decimals, as NASA reports the global mean).
  latest: string;
  latestYear: number;
  recentMean: string;
  recentLabel: string;
  baseline: string;
  band: WarmingBand;
  // "The 2016–2025 average is 0.30 °C below 1.5 °C."
  thresholdNote: string | null;
  accessibilityLabel: string;
}

const round2 = (value: number) => {
  const rounded = Math.round(value * 100) / 100;
  return rounded === 0 ? 0 : rounded;
};

export function formatGlobal(value: number): string {
  const rounded = round2(value);
  let sign = '';
  if (rounded > 0) sign = '+';
  else if (rounded < 0) sign = '−';
  return `${sign}${Math.abs(rounded).toFixed(2)} °C`;
}

// How far the long-term average is from the first Paris limit it has not passed yet.
function thresholdNote(
  label: string,
  value: number,
  thresholds: number[]
): string | null {
  const sorted = [...thresholds].sort((a, b) => a - b);
  const rounded = round2(value);
  const next = sorted.find(limit => rounded < limit);
  if (next !== undefined) {
    return `The ${label} average is ${(next - rounded).toFixed(
      2
    )} °C below ${next} °C.`;
  }
  const highest = sorted[sorted.length - 1];
  return highest === undefined
    ? null
    : `The ${label} average is ${(rounded - highest).toFixed(
        2
      )} °C above ${highest} °C.`;
}

export function presentGlobalWarming(
  data: GlobalWarming
): GlobalWarmingDisplay | null {
  const { available, latest, recentMean } = data;
  if (!available || !latest || !recentMean) {
    return null;
  }
  const latestText = formatGlobal(latest.value);
  const recentText = formatGlobal(recentMean.value);
  const limits = data.thresholds.map(limit => `${limit} °C`).join(' and ');

  return {
    latest: latestText,
    latestYear: latest.year,
    recentMean: recentText,
    recentLabel: recentMean.label,
    baseline: data.baseline,
    band: warmingBand(latest.value),
    thresholdNote: thresholdNote(
      recentMean.label,
      recentMean.value,
      data.thresholds
    ),
    accessibilityLabel:
      `The whole world in ${latest.year}: ${latestText} compared with ${data.baseline}. ` +
      `Average ${recentMean.label}: ${recentText}. ` +
      `Paris Agreement limits: ${limits}, measured as long-term averages.`,
  };
}

export function globalUnavailableMessage(
  reason: GlobalWarming['reason']
): string {
  return reason === 'baseline_incomplete'
    ? 'The global record is missing years it needs for the pre-industrial comparison.'
    : 'The global temperature record is not loaded yet.';
}
