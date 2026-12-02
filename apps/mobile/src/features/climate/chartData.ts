import type { lineDataItem } from 'react-native-gifted-charts';

import { formatMonthNumber } from './format';
import type { Granularity, SeriesPoint, TimeseriesBaseline } from './types';

// The monthly view always shows this many months.
export const MONTHS_SHOWN = 12;

// Labels need this much room on screen, so a 4-digit year is never cut or overlapped.
export const LABEL_MIN_GAP_PX = 30;
// About half the width of a 4-digit year label at caption size.
const LABEL_HALF_WIDTH_PX = 14;

// Same headroom the chart library leaves above its highest value.
const AXIS_HEADROOM = 1.1;
const AXIS_SECTIONS = 4;
// Steps of 1, 2 and 5 (times a power of ten), so axis labels are round numbers.
const NICE_STEPS = [1, 2, 5, 10];

export interface YAxisScale {
  // The value at the bottom of the axis. The chart is drawn from 0, so values are shifted by this.
  offset: number;
  // The highest value on the axis, before the shift. Undefined when there is nothing to plot.
  top: number | undefined;
  // Digits for the axis labels, or undefined to use the default rule.
  decimals: number | undefined;
}

function niceStepAtLeast(raw: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = NICE_STEPS.find(factor => factor * magnitude >= raw);
  return (step ?? 10) * magnitude;
}

// A constant line (yearly charts) or one value per point (monthly charts, where each month is
// compared with the same calendar month of the baseline).
export type BaselineLine = number | number[] | null;

function baselineValues(baseline: BaselineLine): number[] {
  if (baseline === null) {
    return [];
  }
  return (Array.isArray(baseline) ? baseline : [baseline]).filter(
    Number.isFinite
  );
}

// What to draw as the dashed baseline for these points, or null when there is none.
export function baselineLine(
  points: SeriesPoint[],
  granularity: Granularity,
  baseline: TimeseriesBaseline | null
): BaselineLine {
  if (baseline === null) {
    return null;
  }
  if (granularity === 'year') {
    return baseline.value;
  }
  const { monthly } = baseline;
  if (monthly === null || points.length === 0) {
    return null;
  }
  const line = points.map(
    point => monthly[Number(point.period.slice(5, 7)) - 1]?.value
  );
  return line.every(value => value !== undefined) ? (line as number[]) : null;
}

// Amounts start at zero. Everything else gets an axis that fits the data and the baseline, with
// round numbers on the labels.
export function yAxisScale(
  values: (number | null)[],
  baseline: BaselineLine,
  fromZero: boolean
): YAxisScale {
  if (fromZero) {
    return {
      offset: 0,
      top: chartTopValue(values, baseline),
      decimals: undefined,
    };
  }

  const finite = values.filter(
    (value): value is number => value !== null && Number.isFinite(value)
  );
  finite.push(...baselineValues(baseline));
  if (finite.length === 0) {
    return { offset: 0, top: undefined, decimals: undefined };
  }

  const min = Math.min(...finite);
  const max = Math.max(...finite);
  // A flat series still needs some height to draw in.
  const range = max - min || Math.max(Math.abs(max) * 0.05, 1);

  let step = niceStepAtLeast((range * 1.3) / AXIS_SECTIONS);
  let offset = Math.floor((min - range * 0.1) / step) * step;
  while (offset + AXIS_SECTIONS * step < max + range * 0.05) {
    step = niceStepAtLeast(step * 1.01);
    offset = Math.floor((min - range * 0.1) / step) * step;
  }

  return {
    offset: Number(offset.toFixed(6)),
    top: Number((offset + AXIS_SECTIONS * step).toFixed(6)),
    decimals: Math.max(0, -Math.floor(Math.log10(step))),
  };
}

// The library sizes the y-axis from the plotted data only, so a baseline above the data
// would be drawn off the top of the plot. Passing the top in fixes that.
export function chartTopValue(
  values: (number | null)[],
  baseline: BaselineLine
): number | undefined {
  const finite = values.filter(
    (value): value is number => value !== null && Number.isFinite(value)
  );
  finite.push(...baselineValues(baseline));
  if (finite.length === 0) {
    return undefined;
  }

  const top = Math.max(...finite);
  return top > 0 ? top * AXIS_HEADROOM : undefined;
}

// The monthly view shows a rolling window. It ends at the newest month that has a value, so it
// includes the current month when its data has arrived and otherwise the latest months before it.
export function trailingMonths(
  points: SeriesPoint[],
  count: number
): SeriesPoint[] {
  let end = points.length - 1;
  while (end >= 0 && points[end].value === null) {
    end -= 1;
  }
  if (end < 0) {
    return points.slice(-count);
  }
  return points.slice(Math.max(end - count + 1, 0), end + 1);
}

// A gap is an undefined value, so the line breaks there instead of dropping to zero.
export function toChartData(
  points: SeriesPoint[],
  granularity: Granularity,
  spacing: number
): lineDataItem[] {
  const labelled = labelledIndexes(points, spacing);

  return points.map((point, index) => ({
    value: point.value ?? undefined,
    label: labelled.has(index) ? pointLabel(point, granularity) : '',
    hideDataPoint: point.value === null,
  }));
}

// "2025" for a year, "Mar" for a month (the takeaway text carries the year).
function pointLabel(point: SeriesPoint, granularity: Granularity): string {
  return granularity === 'year'
    ? point.period.slice(0, 4)
    : formatMonthNumber(Number(point.period.slice(5, 7)));
}

// A label is kept only if it is far enough from the previous one on screen. The first and last
// labels are drawn inside the plot edges (see TimeseriesChart), so their real position is
// measured from the edge, not from their point.
function labelledIndexes(points: SeriesPoint[], spacing: number): Set<number> {
  const labelled = new Set<number>();
  const lastIndex = points.length - 1;
  const centreOf = (index: number) => {
    if (index === 0) {
      return LABEL_HALF_WIDTH_PX;
    }
    if (index === lastIndex) {
      return lastIndex * spacing - LABEL_HALF_WIDTH_PX;
    }
    return index * spacing;
  };
  let lastCentre = -Infinity;

  points.forEach((_, index) => {
    const centre = centreOf(index);
    if (centre - lastCentre < LABEL_MIN_GAP_PX) {
      return;
    }
    labelled.add(index);
    lastCentre = centre;
  });

  return labelled;
}
