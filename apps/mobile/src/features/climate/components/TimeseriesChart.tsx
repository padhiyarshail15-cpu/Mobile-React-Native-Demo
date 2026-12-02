import { useState } from 'react';

import { View } from 'react-native';

import { LineChart } from 'react-native-gifted-charts';
import type { lineDataItem } from 'react-native-gifted-charts';

import { colors, Text } from '@repo/ui';

import { toChartData, yAxisScale } from '../chartData';
import type { BaselineLine } from '../chartData';
import type { Granularity, SeriesPoint } from '../types';

const CHART_HEIGHT = 160;
const Y_AXIS_WIDTH = 40;
// Wider than one point step on a 45-year axis, so the year is not cut to its first digit.
const LABEL_WIDTH = 40;

type TimeseriesChartProps = {
  points: SeriesPoint[];
  color: string;
  granularity: Granularity;
  // One value for yearly charts, or one per point for monthly charts (see baselineLine).
  baseline?: BaselineLine;
  // Amounts start the axis at zero; other variables zoom to their range.
  fromZero?: boolean;
};

// Measures its own width first: the chart needs a real width, and the card padding is not
// hard-coded here.
export function TimeseriesChart({
  points,
  color,
  granularity,
  baseline = null,
  fromZero = true,
}: TimeseriesChartProps) {
  const [width, setWidth] = useState(0);

  // The library places the y-axis beside the plot, so the plot gets the width left over.
  const plotWidth = Math.max(width - Y_AXIS_WIDTH, 0);
  const spacing = plotWidth / Math.max(points.length - 1, 1);

  // The library always draws from zero, so a zoomed axis is done by shifting every value down by
  // the axis floor and adding it back on the labels.
  const { offset, top, decimals } = yAxisScale(
    points.map(point => point.value),
    baseline,
    fromZero
  );
  const data = toChartData(points, granularity, spacing).map(item => ({
    ...item,
    value: item.value === undefined ? undefined : item.value - offset,
  }));

  // The baseline is a second series, drawn dashed: flat for a single value, seasonal when there
  // is one value per point.
  const baselineData =
    baseline === null
      ? undefined
      : points.map((_, index) => ({
          value:
            (Array.isArray(baseline) ? baseline[index] : baseline) - offset,
        }));

  return (
    <View onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 ? (
        <LineChart
          data={withYearLabels(data, spacing)}
          data2={baselineData}
          maxValue={top === undefined ? undefined : top - offset}
          width={plotWidth}
          spacing={spacing}
          yAxisLabelWidth={Y_AXIS_WIDTH}
          formatYLabel={label => formatAxisValue(label, offset, decimals)}
          height={CHART_HEIGHT}
          color={color}
          color2={colors.textMuted}
          strokeDashArray2={[6, 4]}
          hideDataPoints2
          hideDataPoints
          curved={false}
          isAnimated={true}
          noOfSections={4}
          initialSpacing={0}
          endSpacing={0}
        />
      ) : null}
    </View>
  );
}

function formatAxisValue(
  label: string,
  offset: number,
  decimals: number | undefined
) {
  const value = Number(label) + offset;
  if (decimals !== undefined) {
    return value.toFixed(decimals);
  }
  return Math.abs(value) >= 100 ? value.toFixed(0) : value.toFixed(1);
}

// The library centres each label on its point, so the first and last labels are moved inside
// the plot instead of spilling past the card.
function withYearLabels(
  items: lineDataItem[],
  spacing: number
): lineDataItem[] {
  const last = items.length - 1;

  return items.map((item, index) => {
    if (!item.label) {
      return item;
    }

    const align = index === 0 ? 'left' : index === last ? 'right' : 'center';
    const offset =
      index === 0
        ? spacing / 2
        : index === last
        ? spacing / 2 - LABEL_WIDTH
        : (spacing - LABEL_WIDTH) / 2;

    return {
      ...item,
      labelComponent: () => (
        <View style={{ width: LABEL_WIDTH, marginLeft: offset }}>
          <Text
            variant="caption"
            muted
            numberOfLines={1}
            style={{ textAlign: align }}>
            {item.label}
          </Text>
        </View>
      ),
    };
  });
}
