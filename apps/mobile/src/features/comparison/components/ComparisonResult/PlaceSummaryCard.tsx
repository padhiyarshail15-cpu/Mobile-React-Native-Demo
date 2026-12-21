import { View } from 'react-native';

import { Card, Text } from '@repo/ui';
import { UNAVAILABLE_LABEL, formatAnomaly } from '~/features/climate/format';
import { baselineLabel } from '~/features/climate/historyPresent';
import type { AmountRow } from '~/features/climate/metricDetails';
import { VARIABLE_META } from '~/features/climate/present';

import type { ReadyPlace } from '../../compareHistory';

import { useStyles } from './comparison-result.styles';

type PlaceSummaryCardProps = {
  place: ReadyPlace;
  // The average amounts in the baseline and in the chosen years.
  amounts: AmountRow[];
  color: string;
};

// One place's figures: the same four as in Location details, then the real amounts.
export function PlaceSummaryCard({
  place,
  amounts,
  color,
}: PlaceSummaryCardProps) {
  const styles = useStyles();
  const { location, result, summary } = place;
  const { trend, unit, variable } = result;
  const digits = VARIABLE_META[variable].anomalyDecimals;
  const change = (value: number, decimals = digits) =>
    formatAnomaly(value, decimals, unit);

  const rows: AmountRow[] = [
    {
      label: 'Highest year',
      value: `${summary.highest.year} · ${change(summary.highest.anomaly)}`,
    },
    {
      label: 'Lowest year',
      value: `${summary.lowest.year} · ${change(summary.lowest.anomaly)}`,
    },
    {
      // Trends are small numbers per decade, so they get one more digit.
      label: trend
        ? `Trend per decade, ${trend.fromYear}–${trend.toYear}`
        : 'Trend per decade',
      value: trend ? change(trend.perDecade, digits + 1) : UNAVAILABLE_LABEL,
    },
  ];

  return (
    <Card style={styles.summary}>
      <View style={styles.placeName}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text variant="body" numberOfLines={1} style={styles.name}>
          {location.name}
        </Text>
      </View>
      <View>
        <Text
          variant="title"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ color }}>
          {change(summary.meanAnomaly)}
        </Text>
        <Text variant="caption" muted>
          {`vs ${baselineLabel(result)}`}
        </Text>
      </View>
      <View style={styles.divider} />
      {[...rows, ...amounts].map(row => (
        <View key={row.label}>
          <Text variant="caption" muted>
            {row.label}
          </Text>
          <Text variant="body" style={styles.value}>
            {row.value}
          </Text>
        </View>
      ))}
    </Card>
  );
}
