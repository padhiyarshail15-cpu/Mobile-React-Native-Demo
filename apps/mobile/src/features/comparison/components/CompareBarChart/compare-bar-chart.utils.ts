import type { LineSeries } from '~/components/AnomalyLineChart/anomaly-line-chart.utils';

// The slots of a series' highest and lowest bars: the ones that get a number.
export function extremeSlots(points: LineSeries['points']): Set<number> {
  const bars = points.flatMap(({ anomaly }, index) =>
    anomaly === null ? [] : [{ index, anomaly }]
  );
  if (bars.length === 0) {
    return new Set();
  }
  const highest = bars.reduce((best, bar) =>
    bar.anomaly > best.anomaly ? bar : best
  );
  const lowest = bars.reduce((best, bar) =>
    bar.anomaly < best.anomaly ? bar : best
  );
  return new Set([highest.index, lowest.index]);
}

export interface ValueLabel {
  slot: number;
  // Which of the two bars in the slot, or null for a number centred over the pair.
  side: number | null;
  color: string;
  value: number;
  above: boolean;
  extreme: boolean;
  // 0 sits next to the bars, 1 is one line further out, for a slot where both places have a number.
  row: number;
  // The length of bar the number has to clear, so it never covers one.
  clear: number;
}

// With all values, each number sits on its own bar. Otherwise only each place's highest and lowest
// get one, centred over the pair because the bars are too thin to hold it.
export function valueLabels(
  series: LineSeries[],
  showAll: boolean
): ValueLabel[] {
  const labels: ValueLabel[] = [];
  series.forEach(({ points, color }, side) => {
    const extremes = extremeSlots(points);
    points.forEach(({ anomaly: value }, slot) => {
      const extreme = extremes.has(slot);
      if (value === null || !(showAll || extreme)) {
        return;
      }
      const above = value >= 0;
      const label = { slot, color, value, above, extreme };
      if (showAll) {
        labels.push({ ...label, side, row: 0, clear: Math.abs(value) });
        return;
      }
      const sameSide = series
        .map(other => other.points[slot]?.anomaly ?? null)
        .filter(
          (other): other is number => other !== null && other >= 0 === above
        );
      labels.push({
        ...label,
        side: null,
        row: labels.filter(l => l.slot === slot && l.above === above).length,
        clear: Math.max(...sameSide.map(Math.abs)),
      });
    });
  });
  return labels;
}
