import { useState } from 'react';

import { Animated, View } from 'react-native';

import { Text } from '@repo/ui';
import type { LineSeries } from '~/components/AnomalyLineChart/anomaly-line-chart.utils';
import { ChartLegend } from '~/components/ChartLegend/ChartLegend';
import {
  ALL_VALUES_UP_TO,
  BAR_LENGTH,
  BAR_STAGGER,
  ENTRANCE_MS,
  PLOT_HEIGHT,
  VALUE_ROOM,
  YEAR_LABEL_HEIGHT,
  YEAR_ROW_HEIGHT,
  barHeight,
  barScale,
  signedValue,
  yearStep,
} from '~/features/climate/barScale';
import { useStyles as usePlotStyles } from '~/features/climate/components/AnomalyBarChart/anomaly-bar-chart.styles';
import { useEntrance } from '~/hooks/useEntrance';

import { useStyles } from './compare-bar-chart.styles';
import { extremeSlots, valueLabels } from './compare-bar-chart.utils';

const LABEL_WIDTH = 48;
// Where the two bars sit in a slot, as shares of its width.
const PAIR_START = 0.05;
const BAR_PITCH = 0.46;
const BAR_WIDTH = 0.44;
// About the width of one character of a value, to tell whether it fits across a bar.
const CHAR_WIDTH = 7.5;
const UPRIGHT_LENGTH = 44;

type CompareBarChartProps = {
  // Both places, with the same years in the same order.
  series: [LineSeries, LineSeries];
  // What the line and the bars stand for.
  note: string;
  digits: number;
  // The entrance plays again when this changes.
  motionKey: string;
  accessibilityLabel: string;
};

// Two bars per year, one per place, from a shared zero line. It follows AnomalyBarChart's rules,
// except that the colour stands for the place.
export function CompareBarChart({
  series,
  note,
  digits,
  motionKey,
  accessibilityLabel,
}: CompareBarChartProps) {
  const styles = useStyles();
  const plot = usePlotStyles();
  const [width, setWidth] = useState(0);

  const slots = series[0].points;
  const count = slots.length;
  const progress = useEntrance(motionKey, {
    duration: ENTRANCE_MS,
    enabled: width > 0 && count > 0,
  });
  if (count === 0) {
    return null;
  }

  const slot = width / count;
  const showAll = count <= ALL_VALUES_UP_TO;
  const labels = valueLabels(series, showAll);
  const longest = Math.max(
    0,
    ...labels.map(label => signedValue(label.value, digits).length)
  );
  const upright = showAll && longest * CHAR_WIDTH > slot * BAR_PITCH;
  const rows = (above: boolean) =>
    Math.max(
      1,
      ...labels.filter(l => l.above === above).map(label => label.row + 1)
    );
  // Lines of value text to keep free beyond the longest bar.
  const room = upright ? UPRIGHT_LENGTH / VALUE_ROOM : null;
  const scale = barScale(
    series.flatMap(({ points }) => points.map(point => point.anomaly ?? 0)),
    { up: room ?? rows(true), down: room ?? rows(false) }
  );
  const { zeroY } = scale;
  const step = yearStep(slot);

  return (
    <View style={styles.container}>
      <ChartLegend items={series} />
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        onLayout={event => setWidth(event.nativeEvent.layout.width)}>
        <View
          key={motionKey}
          style={[plot.plot, { height: PLOT_HEIGHT + YEAR_ROW_HEIGHT }]}>
          <View style={[plot.zeroLine, { top: zeroY }]} />
          {width > 0
            ? series.map(({ name, color, points }, side) => {
                const extremes = extremeSlots(points);
                return points.map(({ year, anomaly }, index) => {
                  if (anomaly === null) {
                    return null;
                  }
                  const above = anomaly >= 0;
                  const height = barHeight(anomaly, scale);
                  const start = (index / count) * BAR_STAGGER;
                  return (
                    <Animated.View
                      key={`${name}-${year}`}
                      style={[
                        plot.bar,
                        above ? plot.barAbove : plot.barBelow,
                        {
                          left: slot * (index + PAIR_START + side * BAR_PITCH),
                          width: slot * BAR_WIDTH,
                          top: above ? zeroY - height : zeroY,
                          height,
                          backgroundColor: color,
                          transform: [
                            {
                              scaleY: progress.interpolate({
                                inputRange: [start, start + BAR_LENGTH],
                                outputRange: [0, 1],
                                extrapolate: 'clamp',
                              }),
                            },
                          ],
                        },
                        extremes.has(index) ? undefined : plot.faded,
                      ]}
                    />
                  );
                });
              })
            : null}
          <Animated.View
            style={[
              plot.values,
              {
                opacity: progress.interpolate({
                  inputRange: [BAR_STAGGER + BAR_LENGTH, 1],
                  outputRange: [0, 1],
                  extrapolate: 'clamp',
                }),
              },
            ]}>
            {width > 0
              ? labels.map(label => {
                  const height = barHeight(label.clear, scale);
                  const tip = label.above ? zeroY - height : zeroY + height;
                  const centre =
                    label.side === null
                      ? slot * (label.slot + 0.5)
                      : slot *
                        (label.slot +
                          PAIR_START +
                          label.side * BAR_PITCH +
                          BAR_WIDTH / 2);
                  const boxWidth = upright ? UPRIGHT_LENGTH : LABEL_WIDTH;
                  // An upright box is turned about its middle, so the middle is what gets placed.
                  const offset = upright
                    ? UPRIGHT_LENGTH / 2 + 2
                    : VALUE_ROOM * (label.row + 0.5) + (label.above ? 0 : 2);
                  return (
                    <Text
                      key={`${label.color}-${label.slot}`}
                      variant="caption"
                      numberOfLines={1}
                      style={[
                        plot.valueLabel,
                        label.extreme ? styles.extremeValue : styles.value,
                        upright ? styles.upright : undefined,
                        upright
                          ? label.above
                            ? styles.uprightAbove
                            : styles.uprightBelow
                          : undefined,
                        {
                          left: centre - boxWidth / 2,
                          width: boxWidth,
                          height: VALUE_ROOM,
                          top:
                            (label.above ? tip - offset : tip + offset) -
                            VALUE_ROOM / 2,
                          color: label.color,
                        },
                      ]}>
                      {signedValue(label.value, digits)}
                    </Text>
                  );
                })
              : null}
          </Animated.View>
          {width > 0
            ? slots.map(({ year }, index) =>
                index % step === 0 ? (
                  <Text
                    key={`year-${year}`}
                    variant="caption"
                    numberOfLines={1}
                    style={[
                      plot.yearLabel,
                      {
                        left: slot * (index + 0.5) - LABEL_WIDTH / 2,
                        width: LABEL_WIDTH,
                        height: YEAR_LABEL_HEIGHT,
                        top:
                          PLOT_HEIGHT +
                          (YEAR_ROW_HEIGHT - YEAR_LABEL_HEIGHT) / 2,
                      },
                    ]}>
                    {String(year)}
                  </Text>
                ) : null
              )
            : null}
        </View>
      </View>
      <Text variant="caption" muted>
        {note}
      </Text>
    </View>
  );
}
