import { View } from 'react-native';

import { colors } from '@repo/ui';
import { AnomalyLineChart } from '~/components/AnomalyLineChart/AnomalyLineChart';

import { MAX_BAR_YEARS } from '../../barScale';
import { formatAnomaly, UNAVAILABLE_LABEL } from '../../format';
import type { HistoryRange } from '../../historyPeriod';
import { anomalyColor, baselineLabel } from '../../historyPresent';
import { VARIABLE_META } from '../../present';
import type { HistorySummary, HistoryVariableResult } from '../../types';
import { AnomalyBarChart } from '../AnomalyBarChart/AnomalyBarChart';
import { HighlightStat } from '../HighlightStat/HighlightStat';

import { useStyles } from './history-figures.styles';

type HistoryFiguresProps = {
  result: HistoryVariableResult;
  // result.summary, once the caller has checked that there is one.
  summary: HistorySummary;
  range: HistoryRange;
};

// The four headline figures of a variable and its chart. Used by the History tab's cards.
export function HistoryFigures({
  result,
  summary,
  range,
}: HistoryFiguresProps) {
  const styles = useStyles();
  const meta = VARIABLE_META[result.variable];
  const { trend, unit } = result;
  // Trends are small numbers per decade, so they get one more digit than an anomaly.
  const trendDigits = meta.anomalyDecimals + 1;
  const baseline = baselineLabel(result);
  const firstYear = result.points[0]?.year ?? range.from;
  const extremeLabel = `Highest ${summary.highest.year}, lowest ${summary.lowest.year}.`;

  return (
    <>
      <View style={styles.stats}>
        <HighlightStat
          label={`Average vs ${baseline}`}
          value={formatAnomaly(summary.meanAnomaly, meta.anomalyDecimals, unit)}
          color={anomalyColor(result.variable, summary.meanAnomaly)}
          caption={`${summary.years} complete years`}
        />
        <HighlightStat
          label="Highest year"
          value={`${summary.highest.year} · ${formatAnomaly(
            summary.highest.anomaly,
            meta.anomalyDecimals,
            unit
          )}`}
          color={anomalyColor(result.variable, summary.highest.anomaly)}
        />
        <HighlightStat
          label="Lowest year"
          value={`${summary.lowest.year} · ${formatAnomaly(
            summary.lowest.anomaly,
            meta.anomalyDecimals,
            unit
          )}`}
          color={anomalyColor(result.variable, summary.lowest.anomaly)}
        />
        <HighlightStat
          label="Trend per decade"
          value={
            trend
              ? formatAnomaly(trend.perDecade, trendDigits, unit)
              : UNAVAILABLE_LABEL
          }
          color={
            trend
              ? anomalyColor(result.variable, trend.perDecade)
              : colors.textMuted
          }
          caption={
            trend
              ? `${trend.fromYear}–${trend.toYear}, ${trend.years} years`
              : 'Not enough years for a trend'
          }
        />
      </View>
      <View style={styles.divider} />
      {result.points.length > MAX_BAR_YEARS ? (
        <AnomalyLineChart
          series={[
            { name: meta.label, color: meta.color, points: result.points },
          ]}
          unit={unit}
          digits={meta.anomalyDecimals}
          baseline={baseline}
          motionKey={`${result.variable}:${firstYear}-${range.to}`}
          accessibilityLabel={`Line with a point for each year from ${firstYear} to ${range.to}, compared with ${baseline}. ${extremeLabel}`}
        />
      ) : (
        <AnomalyBarChart
          variable={result.variable}
          points={result.points}
          summary={summary}
          baseline={baseline}
          digits={meta.anomalyDecimals}
          accessibilityLabel={`Bars for each year from ${firstYear} to ${range.to}, compared with ${baseline}. ${extremeLabel}`}
        />
      )}
    </>
  );
}
