import { useState } from 'react';

import { View } from 'react-native';

import { LineChart } from 'react-native-gifted-charts';
import type { lineDataItem } from 'react-native-gifted-charts';

import { Text } from '@repo/ui';

import { toChartData } from '../chartData';
import type { SeriesPoint } from '../types';

const CHART_HEIGHT = 160;
const Y_AXIS_WIDTH = 40;
// Wider than one point step on a 45-year axis, so the year is not cut to its first digit.
const LABEL_WIDTH = 40;

type TimeseriesChartProps = {
  points: SeriesPoint[];
  color: string;
};

// Measures its own width first: the chart needs a real width, and the card padding is not
// hard-coded here.
export function TimeseriesChart({ points, color }: TimeseriesChartProps) {
  const [width, setWidth] = useState(0);

  // The library places the y-axis beside the plot, so the plot gets the width left over.
  const plotWidth = Math.max(width - Y_AXIS_WIDTH, 0);
  const spacing = plotWidth / Math.max(points.length - 1, 1);

  return (
    <View onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 ? (
        <LineChart
          data={withYearLabels(toChartData(points), spacing)}
          width={plotWidth}
          spacing={spacing}
          yAxisLabelWidth={Y_AXIS_WIDTH}
          formatYLabel={formatAxisValue}
          height={CHART_HEIGHT}
          color={color}
          hideDataPoints
          curved={false}
          isAnimated={false}
          noOfSections={4}
          initialSpacing={0}
          endSpacing={0}
        />
      ) : null}
    </View>
  );
}

function formatAxisValue(label: string) {
  const value = Number(label);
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
