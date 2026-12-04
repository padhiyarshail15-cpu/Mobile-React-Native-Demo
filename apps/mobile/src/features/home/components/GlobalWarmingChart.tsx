import { useState } from 'react';

import { View } from 'react-native';

import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { colors } from '@repo/ui';
import type { GlobalYearValue } from '~/features/globalWarming/types';

type GlobalWarmingChartProps = {
  series: GlobalYearValue[];
  thresholds: number[];
  color: string;
  height?: number;
};

const PAD = { top: 14, right: 6, bottom: 22, left: 26 };
const TICK_YEAR = 1950;
const LABEL_FONT = 11;
const THRESHOLD_COLORS = [colors.warmingModerate, colors.warmingHigh];

// The world's yearly temperature against 1850–1900, with the Paris limits as dashed lines.
// Drawn with plain SVG because the chart library always starts its axis at zero, and this series
// dips below zero in the early years. Decoration only: the card carries the numbers as text.
export function GlobalWarmingChart({
  series,
  thresholds,
  color,
  height = 170,
}: GlobalWarmingChartProps) {
  const [width, setWidth] = useState(0);

  if (series.length < 2) {
    return null;
  }

  const values = series.map(point => point.value);
  const yMin = Math.min(-0.3, Math.min(...values) - 0.1);
  const yMax = Math.max(
    Math.max(...thresholds, 0) + 0.2,
    Math.max(...values) + 0.1
  );
  const first = series[0].year;
  const last = series[series.length - 1].year;

  const plotWidth = Math.max(width - PAD.left - PAD.right, 0);
  const plotHeight = height - PAD.top - PAD.bottom;
  const x = (year: number) =>
    PAD.left + ((year - first) / (last - first)) * plotWidth;
  const y = (value: number) =>
    PAD.top + ((yMax - value) / (yMax - yMin)) * plotHeight;

  const points = series
    .map(point => `${x(point.year).toFixed(1)},${y(point.value).toFixed(1)}`)
    .join(' ');
  const end = series[series.length - 1];
  const yTicks = [0, 1, 2].filter(tick => tick >= yMin && tick <= yMax);
  const yearTicks = [first, TICK_YEAR, last].filter(
    year => year >= first && year <= last
  );

  return (
    <View
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      style={{ height }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="global-warming-chart">
      {width > 0 ? (
        <Svg width={width} height={height}>
          {yTicks.map(tick => (
            <SvgText
              key={`y${tick}`}
              x={PAD.left - 6}
              y={y(tick) + 4}
              fontSize={LABEL_FONT}
              fontFamily="Inter"
              fill={colors.textMuted}
              textAnchor="end">
              {tick === 0 ? '0' : `${tick}°`}
            </SvgText>
          ))}
          <Line
            x1={PAD.left}
            x2={PAD.left + plotWidth}
            y1={y(0)}
            y2={y(0)}
            stroke={colors.border}
            strokeWidth={1}
          />
          {thresholds.map((limit, index) => (
            <Line
              key={`l${limit}`}
              x1={PAD.left}
              x2={PAD.left + plotWidth}
              y1={y(limit)}
              y2={y(limit)}
              stroke={THRESHOLD_COLORS[index] ?? colors.warmingHigh}
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
          ))}
          {thresholds.map((limit, index) => (
            <SvgText
              key={`t${limit}`}
              x={PAD.left + 4}
              y={y(limit) - 4}
              fontSize={LABEL_FONT}
              fontFamily="Inter"
              fontWeight="600"
              fill={THRESHOLD_COLORS[index] ?? colors.warmingHigh}>
              {`${limit} °C`}
            </SvgText>
          ))}
          <Polyline
            points={points}
            fill="none"
            stroke={color}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <Circle cx={x(end.year)} cy={y(end.value)} r={4} fill={color} />
          {yearTicks.map((year, index) => (
            <SvgText
              key={`x${year}`}
              x={x(year)}
              y={height - 6}
              fontSize={LABEL_FONT}
              fontFamily="Inter"
              fill={colors.textMuted}
              textAnchor={
                index === 0
                  ? 'start'
                  : index === yearTicks.length - 1
                  ? 'end'
                  : 'middle'
              }>
              {String(year)}
            </SvgText>
          ))}
        </Svg>
      ) : null}
    </View>
  );
}
