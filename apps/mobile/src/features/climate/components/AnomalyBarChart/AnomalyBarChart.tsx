import { useState } from 'react';

import { Animated, View } from 'react-native';

import { Text, colors, fonts } from '@repo/ui';
import { useEntrance } from '~/hooks/useEntrance';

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
} from '../../barScale';
import { anomalyColor } from '../../historyPresent';
import type {
  HistoryPoint,
  HistorySummary,
  HistoryVariable,
} from '../../types';

import { useStyles } from './anomaly-bar-chart.styles';

const YEAR_LABEL_WIDTH = 36;

type AnomalyBarChartProps = {
  variable: HistoryVariable;
  points: HistoryPoint[];
  // The highest and lowest years are highlighted; the rest are faded.
  summary: HistorySummary;
  // The period the zero line stands for, such as "1951–1980".
  baseline: string;
  // Digits shown on each value label.
  digits: number;
  accessibilityLabel: string;
};

// Plain Views rather than a chart library, which has no staggered entrance, Reduce Motion support or
// replay when the years change, and tilts the years differently below zero.
export function AnomalyBarChart({
  variable,
  points,
  summary,
  baseline,
  digits,
  accessibilityLabel,
}: AnomalyBarChartProps) {
  const styles = useStyles();
  const [width, setWidth] = useState(0);

  const count = points.length;
  // Plays again when the years change, not on a refresh of the same years.
  const motionKey = `${variable}:${points[0]?.year}-${points[count - 1]?.year}`;
  const progress = useEntrance(motionKey, {
    duration: ENTRANCE_MS,
    enabled: width > 0 && count > 0,
  });
  if (count === 0) {
    return null;
  }

  const slot = width / count;
  const scale = barScale(points.map(point => point.anomaly ?? 0));
  const { zeroY } = scale;
  const step = yearStep(slot);
  const showAllValues = count <= ALL_VALUES_UP_TO;
  const extremeYears = new Set([summary.highest.year, summary.lowest.year]);

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      <View
        key={motionKey}
        style={[styles.plot, { height: PLOT_HEIGHT + YEAR_ROW_HEIGHT }]}>
        <View style={[styles.zeroLine, { top: zeroY }]} />
        {width > 0
          ? points.map((point, index) => {
              if (point.anomaly === null) {
                return null;
              }
              const above = point.anomaly >= 0;
              const height = barHeight(point.anomaly, scale);
              const start = (index / count) * BAR_STAGGER;
              return (
                <Animated.View
                  key={point.year}
                  style={[
                    styles.bar,
                    above ? styles.barAbove : styles.barBelow,
                    {
                      left: slot * index + slot * 0.16,
                      width: slot * 0.68,
                      top: above ? zeroY - height : zeroY,
                      height,
                      backgroundColor: anomalyColor(variable, point.anomaly),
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
                    extremeYears.has(point.year) ? undefined : styles.faded,
                  ]}
                />
              );
            })
          : null}
        <Animated.View
          style={[
            styles.values,
            {
              opacity: progress.interpolate({
                inputRange: [BAR_STAGGER + BAR_LENGTH, 1],
                outputRange: [0, 1],
                extrapolate: 'clamp',
              }),
            },
          ]}>
          {width > 0
            ? points.map((point, index) => {
                const isExtreme = extremeYears.has(point.year);
                if (point.anomaly === null || !(showAllValues || isExtreme)) {
                  return null;
                }
                const above = point.anomaly >= 0;
                const height = barHeight(point.anomaly, scale);
                const valueWidth = Math.max(slot, 44);
                return (
                  <Text
                    key={point.year}
                    variant="caption"
                    style={[
                      styles.valueLabel,
                      {
                        left: slot * index + slot / 2 - valueWidth / 2,
                        width: valueWidth,
                        top: above
                          ? zeroY - height - VALUE_ROOM
                          : zeroY + height + 2,
                        color: isExtreme
                          ? anomalyColor(variable, point.anomaly)
                          : colors.text,
                        fontFamily: isExtreme ? fonts.bold : fonts.semibold,
                      },
                    ]}>
                    {signedValue(point.anomaly, digits)}
                  </Text>
                );
              })
            : null}
        </Animated.View>
        {width > 0
          ? points.map((point, index) =>
              index % step === 0 ? (
                <Text
                  key={`year-${point.year}`}
                  variant="caption"
                  numberOfLines={1}
                  style={[
                    styles.yearLabel,
                    extremeYears.has(point.year)
                      ? styles.yearExtreme
                      : undefined,
                    {
                      left: slot * index + slot / 2 - YEAR_LABEL_WIDTH / 2,
                      width: YEAR_LABEL_WIDTH,
                      height: YEAR_LABEL_HEIGHT,
                      top:
                        PLOT_HEIGHT + (YEAR_ROW_HEIGHT - YEAR_LABEL_HEIGHT) / 2,
                    },
                  ]}>
                  {String(point.year)}
                </Text>
              ) : null
            )
          : null}
      </View>
      <Text variant="caption" muted>
        {`Line = ${baseline} average. Darker bars = highest and lowest year.`}
      </Text>
    </View>
  );
}
