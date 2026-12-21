import { colors } from '@repo/ui';

import type { HistoryVariable, HistoryVariableResult } from './types';

// Temperature and rain are compared with 1951–1980. The others use 1991–2020, because nothing
// reliable measured them earlier. The API sends the period too; this covers a result with no baseline.
const BASELINE_LABELS: Record<HistoryVariable, string> = {
  temperature: '1951–1980',
  precipitation: '1951–1980',
  humidity: '1991–2020',
  wind: '1991–2020',
  solar: '1991–2020',
};

export const BASELINES_NOTE =
  'Temperature and rain are compared with 1951–1980. Humidity, wind and solar are compared with 1991–2020, the earliest reliable period.';

export function baselineLabel(result: HistoryVariableResult): string {
  return result.baseline?.period ?? BASELINE_LABELS[result.variable];
}

// Warmer or wetter is one colour, cooler or drier another. Only theme tokens, so light and dark mode both work.
export function anomalyColor(
  variable: HistoryVariable,
  anomaly: number
): string {
  const above = anomaly >= 0;
  switch (variable) {
    case 'temperature':
      return above ? colors.warmingModerate : colors.warmingCooling;
    case 'precipitation':
      return above ? colors.precipitation : colors.solar;
    case 'humidity':
      return above ? colors.humidity : colors.solar;
    case 'wind':
      return above ? colors.accent : colors.textMuted;
    case 'solar':
      return above ? colors.solar : colors.textMuted;
  }
}

export function historyUnavailableMessage(
  result: HistoryVariableResult
): string {
  switch (result.reason) {
    case 'no_data':
      return 'No data is stored for this place yet.';
    case 'baseline_incomplete':
      return `There are not enough complete years in ${
        BASELINE_LABELS[result.variable]
      } here to compare against.`;
    default:
      return 'Data not available.';
  }
}

// The variables of the Climate Insight sentence and the share text. The History tab shows all five.
export const HISTORY_VARIABLES: readonly HistoryVariable[] = [
  'temperature',
  'precipitation',
  'humidity',
];
