import { useState } from 'react';

import { Animated, Pressable, View } from 'react-native';

import { LineChart } from 'react-native-gifted-charts';
import type { lineDataItem } from 'react-native-gifted-charts';

import { Text, colors } from '@repo/ui';
import { signedValue } from '~/features/climate/barScale';
import { formatAnomaly } from '~/features/climate/format';
import { useEntrance } from '~/hooks/useEntrance';

import { ChartLegend } from '../ChartLegend/ChartLegend';

import { useStyles } from './anomaly-line-chart.styles';
import {
  extremeLabels,
  lineAxis,
  stepDigits,
} from './anomaly-line-chart.utils';
import type { LineSeries } from './anomaly-line-chart.utils';
import { LineFill } from './LineFill';

const CHART_HEIGHT = 200;
const ENTRANCE_MS = 600;
const Y_AXIS_WIDTH = 44;
// The least room a year gets. Longer ranges scroll sideways rather than squeeze.
const YEAR_WIDTH = 14;
// Room beside the first and last years, so their numbers are not cut off.
const EDGE = 34;
const LABEL_EVERY = 5;
const LABEL_HEIGHT = 18;
const LABEL_WIDTH = 44;
// From the bottom of the year labels up to the bottom of the plot, as the library lays them out.
const LABEL_ROOM = 25;
// The library puts a point's label box this far above the point.
const LABEL_BOX_OFFSET = 10;

type AnomalyLineChartProps = {
  // One or two lines, with the same years in the same order.
  series: LineSeries[];
  unit: string;
  digits: number;
  // The period the zero line stands for, such as "1951–1980".
  baseline: string;
  // The entrance plays again, and the chart returns to the newest years, when this changes.
  motionKey: string;
  accessibilityLabel: string;
};

// One point per year, for ranges too long for bars. It opens at the newest years and scrolls
// sideways to the older ones.
export function AnomalyLineChart({
  series,
  unit,
  digits,
  baseline,
  motionKey,
  accessibilityLabel,
}: AnomalyLineChartProps) {
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const [tappedYear, setTappedYear] = useState<number | null>(null);

  const years = series[0]?.points.map(point => point.year) ?? [];
  const count = years.length;
  const progress = useEntrance(motionKey, {
    duration: ENTRANCE_MS,
    enabled: width > 0 && count > 0,
  });
  if (count === 0) {
    return null;
  }

  // A year from another period may not be here, and then the newest one is shown.
  const selected =
    tappedYear !== null && years.includes(tappedYear)
      ? tappedYear
      : years[count - 1];
  const axis = lineAxis(
    series.flatMap(({ points }) => points.map(point => point.anomaly ?? 0))
  );
  const labels = extremeLabels(series);

  const plotWidth = Math.max(width - Y_AXIS_WIDTH, 0);
  const fitted = (plotWidth - 2 * EDGE) / Math.max(count - 1, 1);
  const scrolls = fitted < YEAR_WIDTH;
  const yearWidth = Math.max(fitted, YEAR_WIDTH);

  // Every value is moved up by the axis minimum, so the library draws one plot from zero. Its own
  // drawing below zero is a separate area with different rules.
  const items = series.map(({ points, color }, line) =>
    points.map(({ year, anomaly }): lineDataItem => {
      const extreme = labels[line].get(year);
      return {
        value: anomaly === null ? undefined : anomaly - axis.min,
        hideDataPoint: anomaly === null || !(extreme || year === selected),
        dataPointColor: color,
        dataPointLabelWidth: LABEL_WIDTH,
        dataPointLabelShiftX: extreme?.shiftX,
        dataPointLabelShiftY:
          LABEL_BOX_OFFSET + (extreme?.above ? -LABEL_HEIGHT - 4 : 6),
        dataPointLabelComponent:
          extreme && anomaly !== null
            ? () => (
                <Text
                  variant="caption"
                  numberOfLines={1}
                  style={[styles.value, { color }]}>
                  {signedValue(anomaly, digits)}
                </Text>
              )
            : undefined,
      };
    })
  );

  // The tap targets are the year labels' columns. Unlike the library's own, they ignore a swipe. The
  // first column also carries the fill, so that it scrolls with the line.
  const data = items[0].map((item, index) => {
    const year = years[index];
    return {
      ...item,
      labelComponent: () => (
        <Pressable
          onPress={() => setTappedYear(year)}
          style={[styles.column, { height: CHART_HEIGHT + LABEL_ROOM }]}>
          {index === 0 ? (
            <View
              pointerEvents="none"
              style={[styles.fill, { left: yearWidth / 2 }]}>
              <LineFill
                series={series}
                axis={axis}
                yearWidth={yearWidth}
                height={CHART_HEIGHT}
              />
            </View>
          ) : null}
          {year === selected ? (
            <View style={[styles.marker, { height: CHART_HEIGHT }]} />
          ) : null}
          {year % LABEL_EVERY === 0 ? (
            <Text
              variant="caption"
              numberOfLines={1}
              style={[styles.yearLabel, { width: LABEL_WIDTH }]}>
              {String(year)}
            </Text>
          ) : null}
        </Pressable>
      ),
    };
  });

  return (
    <View style={styles.container}>
      {series.length > 1 ? <ChartLegend items={series} /> : null}
      <Text variant="body" style={styles.readout}>
        {`${selected}: `}
        {series.map(({ name, color, points }, index) => {
          const anomaly =
            points.find(point => point.year === selected)?.anomaly ?? null;
          const value =
            anomaly === null ? 'no data' : formatAnomaly(anomaly, digits, unit);
          return (
            <Text key={name} variant="body" style={[styles.readout, { color }]}>
              {`${index > 0 ? ' · ' : ''}${
                series.length > 1 ? `${name} ` : ''
              }${value}`}
            </Text>
          );
        })}
      </Text>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        onLayout={event => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 ? (
          <Animated.View key={motionKey} style={{ opacity: progress }}>
            <LineChart
              data={data}
              data2={items[1]}
              color={series[0].color}
              color2={series[1]?.color}
              thickness={2}
              interpolateMissingValues={false}
              width={plotWidth}
              height={CHART_HEIGHT}
              spacing={yearWidth}
              initialSpacing={EDGE}
              // The library adds this twice.
              endSpacing={EDGE / 2}
              maxValue={axis.max - axis.min}
              noOfSections={axis.sections}
              yAxisLabelTexts={axis.values.map(value =>
                signedValue(value, stepDigits(axis.step))
              )}
              yAxisLabelWidth={Y_AXIS_WIDTH}
              yAxisTextStyle={styles.axisLabel}
              yAxisThickness={0}
              xAxisThickness={0}
              rulesLength={plotWidth}
              rulesColor={colors.border}
              rulesType="solid"
              showReferenceLine1
              referenceLine1Position={-axis.min}
              referenceLine1Config={{
                width: plotWidth,
                color: colors.text,
                thickness: 2,
                type: 'solid',
              }}
              disableScroll={!scrolls}
              showScrollIndicator={scrolls}
              scrollToEnd={scrolls}
              scrollAnimation={false}
            />
          </Animated.View>
        ) : null}
      </View>
      <Text variant="caption" muted>
        {`Dark line = ${
          series.length > 1 ? "each place's own " : ''
        }${baseline} average. ${
          scrolls ? 'Swipe to see earlier years. ' : ''
        }Tap a year for its value.`}
      </Text>
    </View>
  );
}
