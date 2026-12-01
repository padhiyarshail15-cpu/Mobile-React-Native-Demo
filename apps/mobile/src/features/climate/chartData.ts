import type { lineDataItem } from 'react-native-gifted-charts';

import type { SeriesPoint } from './types';

// A 45-year axis cannot print every year, so only every fifth label is shown.
export const AXIS_LABEL_EVERY = 5;

// A gap is an undefined value, so the line breaks there instead of dropping to zero.
export function toChartData(points: SeriesPoint[]): lineDataItem[] {
  return points.map((point, index) => ({
    value: point.value ?? undefined,
    label: index % AXIS_LABEL_EVERY === 0 ? point.period : '',
    hideDataPoint: point.value === null,
  }));
}
