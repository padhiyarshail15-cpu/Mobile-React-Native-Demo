import { formatAnomaly, formatMetric } from './format';
import { baselineLabel } from './historyPresent';
import { VARIABLE_META, dataTypeLabel } from './present';
import type { HistoryVariable, HistoryVariableResult } from './types';

// What the number means, in one or two sentences per variable.
export const UNIT_NOTES: Record<HistoryVariable, string> = {
  temperature:
    'The change is measured by weather stations (NASA GISTEMP). The average temperatures are from NASA POWER, and the one for 1951–1980 is an estimate.',
  precipitation:
    'Millimetres of rain in a year, measured by rain gauges and added up from monthly totals.',
  humidity: 'Relative humidity at 2 m above the ground, in %.',
  wind: 'Wind speed at 10 m above the ground, in metres per second.',
  solar: 'Sunlight reaching the ground, in kWh per m² per day.',
};

// The word for a year above and below the baseline.
const CHANGE_WORDS: Record<HistoryVariable, { up: string; down: string }> = {
  temperature: { up: 'warmer', down: 'cooler' },
  precipitation: { up: 'wetter', down: 'drier' },
  humidity: { up: 'more humid', down: 'less humid' },
  wind: { up: 'windier', down: 'calmer' },
  solar: { up: 'sunnier', down: 'less sunny' },
};

// "0.7 °C warmer", or null when the change rounds to nothing.
function changeWords(
  { variable, unit }: HistoryVariableResult,
  anomaly: number
): string | null {
  const signed = formatAnomaly(
    anomaly,
    VARIABLE_META[variable].anomalyDecimals,
    unit
  );
  const words = CHANGE_WORDS[variable];
  // The sign comes from the rounded number, so "−0.0" never reads as below.
  if (signed.startsWith('+')) {
    return `${signed.slice(1)} ${words.up}`;
  }
  if (signed.startsWith('−')) {
    return `${signed.slice(1)} ${words.down}`;
  }
  return null;
}

// The years a result covers: "2016–2025", or "2025" for a single year.
export function yearsLabel({ points }: HistoryVariableResult): string {
  const first = points[0]?.year;
  const last = points[points.length - 1]?.year;
  if (first === undefined || last === undefined) {
    return '';
  }
  return first === last ? String(first) : `${first}–${last}`;
}

// What the chosen years show against the baseline, then the latest year on its own.
export function metricInsight(result: HistoryVariableResult): string | null {
  const { summary } = result;
  if (!result.available || !summary) {
    return null;
  }
  const baseline = `the ${baselineLabel(result)} average`;
  const change = changeWords(result, summary.meanAnomaly);
  const sentence = change
    ? `${yearsLabel(result)} was ${change} than ${baseline}.`
    : `${yearsLabel(result)} was about the same as ${baseline}.`;
  if (summary.years < 2) {
    return sentence;
  }
  const latest =
    changeWords(result, summary.latest.anomaly) ?? 'about the same';
  return `${sentence} The latest year, ${summary.latest.year}, was ${latest}.`;
}

export interface AmountRow {
  label: string;
  value: string;
}

// The real amounts behind the change. Empty for temperature, which GISTEMP gives only as a change.
export function amountRows(result: HistoryVariableResult): AmountRow[] {
  const { baseline, summary, unit, variable } = result;
  if (!baseline || baseline.value === null || !summary) {
    return [];
  }
  const { decimals } = VARIABLE_META[variable];
  return [
    {
      label: `${baseline.period} average`,
      value: formatMetric(baseline.value, decimals, unit),
    },
    {
      label: `${yearsLabel(result)} average`,
      value: formatMetric(baseline.value + summary.meanAnomaly, decimals, unit),
    },
  ];
}

export interface DataSource {
  name: string;
  url: string;
  // Labels of the variables this source supplies, e.g. "Temperature".
  variables: string[];
  // e.g. "Reanalysis", "Satellite-derived".
  dataTypes: string[];
  // The newest download, or null when it is not known.
  retrievedAt: string | null;
}

// One entry per distinct source and documentation link, so humidity, wind and solar show NASA POWER once.
export function dataSources(results: HistoryVariableResult[]): DataSource[] {
  const sources = new Map<string, DataSource>();

  for (const { variable, provenance } of results) {
    if (!provenance) {
      continue;
    }
    const key = `${provenance.sourceName}|${provenance.sourceUrl}`;
    const source = sources.get(key) ?? {
      name: provenance.sourceName,
      url: provenance.sourceUrl,
      variables: [],
      dataTypes: [],
      retrievedAt: null,
    };
    source.variables.push(VARIABLE_META[variable].label);
    const dataType = dataTypeLabel(provenance.dataType);
    if (!source.dataTypes.includes(dataType)) {
      source.dataTypes.push(dataType);
    }
    // ISO timestamps sort as text.
    const { retrievedAt } = provenance;
    if (
      retrievedAt &&
      (source.retrievedAt === null || retrievedAt > source.retrievedAt)
    ) {
      source.retrievedAt = retrievedAt;
    }
    sources.set(key, source);
  }

  return [...sources.values()];
}
