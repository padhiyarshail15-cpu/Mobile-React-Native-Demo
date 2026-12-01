import { formatAnomaly, formatMetric, formatYearMonth } from './format';
import type { Granularity, SeriesPoint } from './types';

export interface TakeawayInput {
  points: SeriesPoint[];
  granularity: Granularity;
  unit: string;
  decimals: number;
  anomalyDecimals: number;
  baseline: { period: string; value: number } | null;
}

interface ValidPoint extends SeriesPoint {
  value: number;
}

export function takeawayLines(input: TakeawayInput): string[] {
  const valid = input.points.filter(
    (point): point is ValidPoint => point.value !== null
  );
  if (valid.length === 0) {
    return ['No data in this range.'];
  }

  const { highest, lowest } = extremes(valid);
  const lines = [
    `Highest ${periodLabel(highest, input.granularity)}: ${formatMetric(
      highest.value,
      input.decimals,
      input.unit
    )}. Lowest ${periodLabel(lowest, input.granularity)}: ${formatMetric(
      lowest.value,
      input.decimals,
      input.unit
    )}.`,
  ];

  // The baseline is a yearly value, so it is only compared with yearly points.
  if (input.baseline && input.granularity === 'year') {
    const latest = valid[valid.length - 1];
    const anomaly = latest.value - input.baseline.value;
    lines.push(
      `Latest ${periodLabel(latest, input.granularity)} is ${formatAnomaly(
        anomaly,
        input.anomalyDecimals,
        input.unit
      )} vs ${input.baseline.period}.`
    );
  }

  return lines;
}

function extremes(valid: ValidPoint[]) {
  let highest = valid[0];
  let lowest = valid[0];
  for (const point of valid) {
    if (point.value > highest.value) {
      highest = point;
    }
    if (point.value < lowest.value) {
      lowest = point;
    }
  }
  return { highest, lowest };
}

function periodLabel(point: SeriesPoint, granularity: Granularity): string {
  return granularity === 'month' ? formatYearMonth(point.period) : point.period;
}
