import { colors } from '@repo/ui';

import { UNAVAILABLE_LABEL, formatAnomaly, formatMetric } from './format';
import type {
  ClimateSummary,
  ClimateVariable,
  UnavailableReason,
  VariableSummary,
} from './types';

interface VariableMeta {
  label: string;
  // Digits shown for a value. Rain is a total of hundreds of mm, so none.
  decimals: number;
  // Digits shown for an anomaly or a trend. Wind and solar move by hundredths, which one digit would hide.
  anomalyDecimals: number;
  color: string;
  // Amounts (rain, sunshine) are charted from zero. The others zoom to their range, because a
  // 1 °C change would otherwise be a flat line on a 0 to 30 axis.
  chartFromZero: boolean;
}

export const VARIABLE_META: Record<ClimateVariable, VariableMeta> = {
  temperature: {
    label: 'Temperature',
    decimals: 1,
    anomalyDecimals: 1,
    color: colors.temperature,
    chartFromZero: false,
  },
  precipitation: {
    label: 'Rain',
    decimals: 0,
    anomalyDecimals: 0,
    color: colors.precipitation,
    chartFromZero: true,
  },
  humidity: {
    label: 'Humidity',
    decimals: 0,
    anomalyDecimals: 1,
    color: colors.humidity,
    chartFromZero: false,
  },
  wind: {
    label: 'Wind',
    decimals: 1,
    anomalyDecimals: 2,
    color: colors.accent,
    chartFromZero: false,
  },
  solar: {
    label: 'Solar',
    decimals: 1,
    anomalyDecimals: 2,
    color: colors.solar,
    chartFromZero: true,
  },
};

const DATA_TYPE_LABELS: Record<string, string> = {
  observed: 'Observed',
  reanalysis: 'Reanalysis',
  satellite_derived: 'Satellite-derived',
  projection: 'Projection',
};

export function dataTypeLabel(dataType: string): string {
  return DATA_TYPE_LABELS[dataType] ?? dataType;
}

const UNAVAILABLE_MESSAGES: Record<UnavailableReason, string> = {
  no_data: 'No data is stored for this place yet.',
  baseline_incomplete:
    'The 1991–2020 baseline needs every year complete, and some are missing here.',
};

export function unavailableMessage(variable: VariableSummary): string {
  return variable.reason
    ? UNAVAILABLE_MESSAGES[variable.reason]
    : 'Data not available.';
}

// A value is shown only when the API says it is available AND sent the current period.
export function formatCurrentValue(variable: VariableSummary): string {
  if (!variable.available || !variable.current) {
    return UNAVAILABLE_LABEL;
  }
  return formatMetric(
    variable.current.value,
    VARIABLE_META[variable.variable].decimals,
    variable.unit
  );
}

export function formatCurrentAnomaly(variable: VariableSummary): string {
  if (!variable.available || !variable.current) {
    return UNAVAILABLE_LABEL;
  }
  return formatAnomaly(
    variable.current.anomaly,
    VARIABLE_META[variable.variable].anomalyDecimals,
    variable.unit
  );
}

export function formatBaselineValue(variable: VariableSummary): string {
  if (!variable.available || !variable.baseline) {
    return UNAVAILABLE_LABEL;
  }
  return formatMetric(
    variable.baseline.value,
    VARIABLE_META[variable.variable].decimals,
    variable.unit
  );
}

// The footer under the Home numbers. Weather variables share one source line; solar gets its
// own line when it is a different kind of data or a different grid.
export function sourceLines(summary: ClimateSummary): string[] {
  const { variables, baseline } = summary;
  const main = [
    variables.temperature,
    variables.precipitation,
    variables.humidity,
    variables.wind,
  ].find(variable => variable.provenance !== null)?.provenance;
  const solar = variables.solar.provenance;

  const lines: string[] = [];
  if (main) {
    lines.push(
      `Source: ${main.sourceName} (${dataTypeLabel(main.dataType)}) · ${
        main.spatialResolution
      } · Baseline ${baseline.period}`
    );
  }
  if (
    solar &&
    (!main ||
      solar.dataType !== main.dataType ||
      solar.spatialResolution !== main.spatialResolution)
  ) {
    lines.push(
      `Solar: ${solar.sourceName} (${dataTypeLabel(solar.dataType)}) · ${
        solar.spatialResolution
      }`
    );
  }
  return lines;
}
