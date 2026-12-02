import { BASELINE_LABEL } from './analysis';
import type { ClimateLocation, VariableAnalysis } from './analysis.types';

// Anomalies smaller than this are called "close to" the baseline instead of above or below it.
export const CLOSE_TO_BASELINE_C = 0.25;

// Math.round rounds halves up (27.65 → 27.7); toFixed would give 27.6 because 27.65 is stored as 27.6499…
const oneDecimal = (value: number): string =>
  (Math.round(value * 10) / 10).toFixed(1);

export const placeName = (location: ClimateLocation): string =>
  location.level === 'city'
    ? location.name
    : `the representative point for ${location.name}`;

// A fixed template filled with computed numbers. It says what the data shows, and never why.
export function buildInsight(
  location: ClimateLocation,
  temperature: VariableAnalysis
): string | null {
  const current = temperature.current;
  if (!temperature.available || !current) {
    return null;
  }

  const place = placeName(location);
  const value = oneDecimal(current.value);
  const baseline = oneDecimal(current.baselineSamePeriod);
  const against =
    current.kind === 'year_to_date'
      ? `the ${BASELINE_LABEL} average for the same months`
      : `the ${BASELINE_LABEL} average`;

  let sentence: string;
  if (Math.abs(current.anomaly) < CLOSE_TO_BASELINE_C) {
    sentence = `For ${place}, the average temperature in ${current.label} was ${value} °C, close to ${against} of ${baseline} °C.`;
  } else {
    const direction = current.anomaly > 0 ? 'above' : 'below';
    sentence = `For ${place}, the average temperature in ${
      current.label
    } was ${value} °C, ${oneDecimal(
      Math.abs(current.anomaly)
    )} °C ${direction} ${against} of ${baseline} °C.`;
  }

  if (current.fallbackReason === 'too_few_months') {
    sentence += ` ${current.partialYear} does not have enough months of data yet, so the last complete year is shown.`;
  }

  return sentence;
}
