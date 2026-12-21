import { formatAnomaly } from './format';
import {
  HISTORY_VARIABLES,
  anomalyColor,
  baselineLabel,
} from './historyPresent';
import { VARIABLE_META } from './present';
import type { ClimateHistory, HistoryVariable } from './types';

// A piece of the insight sentence. Pieces with a colour are the values to highlight.
export type InsightPart = {
  text: string;
  color?: string;
};

const SENTENCE_STARTS: Record<HistoryVariable, string> = {
  temperature: 'the average temperature',
  precipitation: 'Yearly rain',
  humidity: 'Humidity',
  wind: 'Wind speed',
  solar: 'Sunlight',
};

// Says what the data shows, never why. A variable with no result is left out.
export function insightParts(history: ClimateHistory): InsightPart[] {
  const { location, range } = history;
  const rangeLabel = `${range.from}–${range.to}`;
  const place =
    location.level === 'city'
      ? location.name
      : `the representative point for ${location.name}`;
  const parts: InsightPart[] = [];

  for (const name of HISTORY_VARIABLES) {
    const result = history.variables[name];
    const { summary, unit } = result;
    if (!result.available || !summary) {
      continue;
    }
    const decimals = VARIABLE_META[name].anomalyDecimals;
    const start =
      parts.length === 0
        ? `For ${place}, ${SENTENCE_STARTS[name]}`
        : ` ${capitalise(SENTENCE_STARTS[name])}`;
    parts.push(
      { text: `${start} in ${rangeLabel} was ` },
      {
        text: formatAnomaly(summary.meanAnomaly, decimals, unit),
        color: anomalyColor(name, summary.meanAnomaly),
      },
      { text: ` compared with ${baselineLabel(result)}.` }
    );
    if (name === 'temperature') {
      parts.push(
        { text: ` The warmest year was ${summary.highest.year} (` },
        {
          text: formatAnomaly(summary.highest.anomaly, decimals, unit),
          color: anomalyColor(name, summary.highest.anomaly),
        },
        { text: ').' }
      );
    }
  }

  return parts;
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
