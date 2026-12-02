import { formatAnomaly, formatMetric } from './format';
import { VARIABLE_META, dataTypeLabel } from './present';
import type { ClimateVariable, VariableIndicator } from './types';

// Rain is a yearly total; every other variable is a yearly average.
export const VALUE_KIND: Record<ClimateVariable, string> = {
  temperature: 'Annual average',
  precipitation: 'Annual total',
  humidity: 'Annual average',
  wind: 'Annual average',
  solar: 'Annual average',
};

// What the number means and which unit it is in, in one line per variable.
export const UNIT_NOTES: Record<ClimateVariable, string> = {
  temperature: 'Air temperature at 2 m above the ground, in °C.',
  precipitation:
    'Millimetres of rain in the year. NASA gives mm per day, so each month is multiplied by its days and added up.',
  humidity: 'Relative humidity at 2 m above the ground, in %.',
  wind: 'Wind speed at 10 m above the ground, in metres per second.',
  solar: 'Sunlight reaching the ground, in kWh per m² per day.',
};

// One sentence about the last complete year, worked out from numbers the API already gave.
export function metricInsight(variable: VariableIndicator): string | null {
  const year = variable.lastCompleteYear;
  const baseline = variable.baseline;
  if (!year || !baseline) {
    return null;
  }

  const { label, decimals, anomalyDecimals } = VARIABLE_META[variable.variable];
  const verb = variable.variable === 'precipitation' ? 'totalled' : 'averaged';
  const value = formatMetric(year.value, decimals, variable.unit);
  const signed = formatAnomaly(year.anomaly, anomalyDecimals, variable.unit);

  // The sign comes from the rounded number, so "−0.0" never reads as below.
  let comparison = 'about the same as';
  if (signed.startsWith('+')) {
    comparison = `${signed.slice(1)} above`;
  } else if (signed.startsWith('−')) {
    comparison = `${signed.slice(1)} below`;
  }
  return `${label} in ${year.year} ${verb} ${value}, ${comparison} the ${baseline.period} average.`;
}

// The newest retrieval date over all variables, or null when nothing has been retrieved.
// ISO timestamps sort as text.
export function lastUpdated(variables: VariableIndicator[]): string | null {
  const dates = variables
    .map(variable => variable.provenance?.retrievedAt)
    .filter((date): date is string => typeof date === 'string');
  return dates.length === 0 ? null : dates.reduce((a, b) => (a > b ? a : b));
}

export interface DataSource {
  name: string;
  url: string;
  // Labels of the variables this source supplies, e.g. "Temperature".
  variables: string[];
  // e.g. "Reanalysis", "Satellite-derived".
  dataTypes: string[];
}

// One entry per distinct source and documentation link, so a place whose five variables all come
// from NASA POWER shows one source, not five.
export function dataSources(variables: VariableIndicator[]): DataSource[] {
  const sources = new Map<string, DataSource>();

  for (const variable of variables) {
    const provenance = variable.provenance;
    if (!provenance) {
      continue;
    }
    const key = `${provenance.sourceName}|${provenance.sourceUrl}`;
    const source = sources.get(key) ?? {
      name: provenance.sourceName,
      url: provenance.sourceUrl,
      variables: [],
      dataTypes: [],
    };
    source.variables.push(VARIABLE_META[variable.variable].label);
    const dataType = dataTypeLabel(provenance.dataType);
    if (!source.dataTypes.includes(dataType)) {
      source.dataTypes.push(dataType);
    }
    sources.set(key, source);
  }

  return [...sources.values()];
}
