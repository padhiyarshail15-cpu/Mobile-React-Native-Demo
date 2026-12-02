import {
  formatAnomaly,
  formatMetric,
  formatMonthNumber,
  formatYearMonth,
} from './format';
import type { Granularity, SeriesPoint, TimeseriesBaseline } from './types';

export interface TakeawayInput {
  points: SeriesPoint[];
  granularity: Granularity;
  unit: string;
  decimals: number;
  anomalyDecimals: number;
  baseline: TimeseriesBaseline | null;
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

  // A year is compared with the yearly baseline, a month with the same calendar month of it.
  const latest = valid[valid.length - 1];
  const reference = baselineFor(input, latest);
  if (reference) {
    lines.push(
      `Latest ${periodLabel(latest, input.granularity)} is ${formatAnomaly(
        latest.value - reference.value,
        input.anomalyDecimals,
        input.unit
      )} ${reference.text}.`
    );
  }

  return lines;
}

function baselineFor(
  { baseline, granularity }: TakeawayInput,
  latest: SeriesPoint
): { value: number; text: string } | null {
  if (!baseline) {
    return null;
  }
  if (granularity === 'year') {
    return { value: baseline.value, text: `vs ${baseline.period}` };
  }

  const month = Number(latest.period.slice(5, 7));
  const monthBaseline = baseline.monthly?.find(item => item.month === month);
  return monthBaseline
    ? {
        value: monthBaseline.value,
        text: `vs the ${baseline.period} ${formatMonthNumber(month)} average`,
      }
    : null;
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
