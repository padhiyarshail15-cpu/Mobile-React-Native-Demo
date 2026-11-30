import { Card, Text } from '@repo/ui';

import { formatMetric } from '../format';
import {
  VARIABLE_META,
  formatBaselineValue,
  formatCurrentAnomaly,
  formatCurrentValue,
} from '../present';
import type { VariableSummary } from '../types';

import { useStyles } from './ClimateCard.styles';

type ClimateCardProps = {
  // The temperature variable. The caller has checked it has a current period.
  temperature: VariableSummary;
  baseline: string;
};

export function ClimateCard({ temperature, baseline }: ClimateCardProps) {
  const styles = useStyles();
  const current = temperature.current;
  if (!current) {
    return null;
  }

  const isYearToDate = current.kind === 'year_to_date';
  const comparison = isYearToDate
    ? `Same months of ${baseline} averaged ${formatMetric(
        current.baselineSamePeriod,
        VARIABLE_META.temperature.decimals,
        temperature.unit
      )}`
    : `${baseline} average: ${formatBaselineValue(temperature)}`;

  return (
    <Card accessibilityLabel="Mean temperature">
      <Text variant="caption" muted>
        {`${isYearToDate ? 'Mean temperature' : 'Annual mean'} · ${
          current.label
        }`}
      </Text>
      <Text variant="title" style={styles.value}>
        {formatCurrentValue(temperature)}
      </Text>
      <Text variant="body" muted>
        {`Anomaly ${formatCurrentAnomaly(temperature)} vs ${baseline} baseline`}
      </Text>
      <Text variant="caption" muted>
        {comparison}
      </Text>
    </Card>
  );
}
