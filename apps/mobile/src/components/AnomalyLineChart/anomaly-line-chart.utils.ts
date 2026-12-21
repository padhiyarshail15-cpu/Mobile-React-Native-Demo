export interface LinePoint {
  year: number;
  anomaly: number | null;
}

export interface LineSeries {
  name: string;
  color: string;
  points: LinePoint[];
}

export interface LineAxis {
  min: number;
  max: number;
  step: number;
  sections: number;
  // Bottom to top.
  values: number[];
}

// About this many steps fit the height; rounding can add one at either end.
const TARGET_SECTIONS = 7;
// Extra room beyond the data, as a share of its span, so the highest and lowest numbers fit.
const HEADROOM = 0.12;

// A value axis with round steps that always includes zero, the baseline.
export function lineAxis(anomalies: number[]): LineAxis {
  const low = Math.min(0, ...anomalies);
  const high = Math.max(0, ...anomalies);
  const room = (high - low || 1) * HEADROOM;
  const bottom = low < 0 ? low - room : 0;
  const top = high > 0 || low === 0 ? high + room : 0;

  const step = roundStep((top - bottom) / TARGET_SECTIONS);
  const below = Math.ceil(-bottom / step);
  const above = Math.ceil(top / step);
  const sections = below + above;
  return {
    min: -below * step,
    max: above * step,
    step,
    sections,
    values: Array.from(
      { length: sections + 1 },
      (_, index) => (index - below) * step
    ),
  };
}

// The next 1, 2 or 5 times a power of ten.
function roundStep(rough: number): number {
  const power = 10 ** Math.floor(Math.log10(rough));
  const factor = [1, 2, 5].find(candidate => candidate * power >= rough) ?? 10;
  return factor * power;
}

// Digits that tell the steps apart: 0.5 needs one, 200 needs none.
export function stepDigits(step: number): number {
  return Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
}

export interface ExtremeLabel {
  above: boolean;
  shiftX: number;
}

// Closer than this many years, two places' numbers would touch.
const LABEL_YEARS = 2;
const LABEL_SHIFT = 18;

// Each series' highest and lowest years. Highest numbers go above the line and lowest below it. Two
// numbers that would touch move apart sideways, the earlier year to the left.
export function extremeLabels(
  series: LineSeries[]
): Map<number, ExtremeLabel>[] {
  const extremes = series.map(({ points }) => {
    const real = points.flatMap(({ year, anomaly }) =>
      anomaly === null ? [] : [{ year, anomaly }]
    );
    if (real.length === 0) {
      return null;
    }
    return {
      highest: real.reduce((a, b) => (b.anomaly > a.anomaly ? b : a)).year,
      lowest: real.reduce((a, b) => (b.anomaly < a.anomaly ? b : a)).year,
    };
  });

  return extremes.map((own, index) => {
    const labels = new Map<number, ExtremeLabel>();
    if (!own) {
      return labels;
    }
    const other = extremes[index === 0 ? 1 : 0];
    for (const kind of ['lowest', 'highest'] as const) {
      const gap = other ? own[kind] - other[kind] : Infinity;
      const before = gap < 0 || (gap === 0 && index === 0);
      labels.set(own[kind], {
        above: kind === 'highest',
        shiftX:
          Math.abs(gap) > LABEL_YEARS ? 0 : before ? -LABEL_SHIFT : LABEL_SHIFT,
      });
    }
    return labels;
  });
}

// The area between a line and the bottom of the plot, as one closed shape per unbroken run of years.
export function fillPath(
  points: LinePoint[],
  { min, max }: LineAxis,
  yearWidth: number,
  height: number
): string {
  const runs: { x: number; y: number }[][] = [[]];
  points.forEach(({ anomaly }, index) => {
    if (anomaly === null) {
      runs.push([]);
      return;
    }
    runs[runs.length - 1].push({
      x: index * yearWidth,
      y: height * (1 - (anomaly - min) / (max - min)),
    });
  });
  return runs
    .filter(run => run.length > 1)
    .map(run => {
      const line = run.map(({ x, y }) => `L${x} ${y}`).join(' ');
      return `M${run[0].x} ${height} ${line} L${
        run[run.length - 1].x
      } ${height} Z`;
    })
    .join(' ');
}
