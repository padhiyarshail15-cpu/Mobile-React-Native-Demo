import { View } from 'react-native';

import { Card, Text } from '@repo/ui';
import { chartHeading, sourceLine } from '~/features/climate/chartNotes';
import { TimeseriesChart } from '~/features/climate/components/TimeseriesChart';
import { formatAnomaly, formatMetric } from '~/features/climate/format';
import { VARIABLE_META } from '~/features/climate/present';

import { toSeriesPoints } from '../compareSeries';
import { PLACE_COLORS, anomalyUnit } from '../present';
import type {
  ClimateComparison,
  ComparedLocation,
  PlaceSummary,
} from '../types';

import { useStyles } from './ComparisonResult.styles';

type ComparisonResultProps = {
  comparison: ClimateComparison;
};

// The answer to a comparison: both places over time on one chart, a card per place for the latest
// year both have, the server's takeaway, and anything that changes how to read it.
export function ComparisonResult({ comparison }: ComparisonResultProps) {
  const styles = useStyles();
  const { variable, unit, points, locations, summaries, provenance } =
    comparison;
  const meta = VARIABLE_META[variable];
  const [first, second] = locations;

  const hasGap = points.some(row => row.a === null || row.b === null);
  const sameResolution = first.resolution === second.resolution;
  const source = sourceLine(provenance, 'year');

  return (
    <View style={styles.section}>
      <Card style={styles.card}>
        <Text variant="heading">{meta.label}</Text>
        <Text variant="caption">{chartHeading(variable, 'year', unit)}</Text>
        <TimeseriesChart
          points={toSeriesPoints(points, 'a')}
          secondSeries={{
            points: toSeriesPoints(points, 'b'),
            color: PLACE_COLORS.second,
          }}
          color={PLACE_COLORS.first}
          granularity="year"
          fromZero={meta.chartFromZero}
        />
        <View style={styles.swatch}>
          <View style={[styles.dot, { backgroundColor: PLACE_COLORS.first }]} />
          <Text variant="caption">{first.name}</Text>
        </View>
        <View style={styles.swatch}>
          <View
            style={[styles.dot, { backgroundColor: PLACE_COLORS.second }]}
          />
          <Text variant="caption">{second.name}</Text>
        </View>
        {hasGap ? (
          <Text variant="caption" muted>
            A gap means that year has no complete value yet; the current year is
            still in progress.
          </Text>
        ) : null}
      </Card>

      <View style={styles.cards}>
        <SummaryCard
          location={first}
          summary={summaries[0]}
          comparison={comparison}
          color={PLACE_COLORS.first}
        />
        <SummaryCard
          location={second}
          summary={summaries[1]}
          comparison={comparison}
          color={PLACE_COLORS.second}
        />
      </View>

      <Card style={styles.card}>
        <Text variant="heading">Key takeaway</Text>
        <Text variant="body">{comparison.takeaway}</Text>
      </Card>

      {comparison.differences.length > 0 ? (
        <Card style={styles.card}>
          <Text variant="heading">Good to know</Text>
          {comparison.differences.map(difference => (
            <Text key={difference} variant="caption">
              {`• ${difference}`}
            </Text>
          ))}
        </Card>
      ) : null}

      <View style={styles.card}>
        {sameResolution ? (
          <Text variant="caption" muted>
            {`Each value is an average over a ${first.resolution}.`}
          </Text>
        ) : null}
        {source ? (
          <Text variant="caption" muted>
            {source}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

type SummaryCardProps = {
  location: ComparedLocation;
  summary: PlaceSummary;
  comparison: ClimateComparison;
  color: string;
};

function SummaryCard({
  location,
  summary,
  comparison,
  color,
}: SummaryCardProps) {
  const styles = useStyles();
  const { decimals, anomalyDecimals } = VARIABLE_META[comparison.variable];

  return (
    <Card style={styles.summary}>
      <View style={styles.swatch}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text variant="body" numberOfLines={1}>
          {location.name}
        </Text>
      </View>
      <Text variant="title">
        {formatMetric(summary.value, decimals, comparison.unit)}
      </Text>
      <Text variant="caption" muted>
        {`Year ${summary.year}`}
      </Text>
      <Text variant="caption">
        {`${formatAnomaly(
          summary.anomaly,
          anomalyDecimals,
          anomalyUnit(comparison.unit)
        )} vs ${comparison.baseline.period}`}
      </Text>
    </Card>
  );
}
