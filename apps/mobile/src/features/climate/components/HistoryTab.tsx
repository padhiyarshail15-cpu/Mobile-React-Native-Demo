import { View } from 'react-native';

import { Card, Text } from '@repo/ui';

import { formatAnomaly, formatMetric, formatMonthNumber } from '../format';
import { VARIABLE_META, unavailableMessage } from '../present';
import { CLIMATE_VARIABLES } from '../types';
import type { ClimateIndicators, VariableIndicator } from '../types';

import { DetailRow } from './DetailRow';
import { useStyles } from './DetailsTabs.styles';

type HistoryTabProps = {
  data: ClimateIndicators;
};

export function HistoryTab({ data }: HistoryTabProps) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <Text variant="caption" muted>
        {`Each year is compared with the ${data.baseline.period} baseline. Charts come later.`}
      </Text>
      {CLIMATE_VARIABLES.map(name => (
        <VariableHistory
          key={name}
          variable={data.variables[name]}
          baseline={data.baseline.period}
        />
      ))}
    </View>
  );
}

type VariableHistoryProps = {
  variable: VariableIndicator;
  baseline: string;
};

function VariableHistory({ variable, baseline }: VariableHistoryProps) {
  const styles = useStyles();
  const { label, decimals, anomalyDecimals } = VARIABLE_META[variable.variable];
  const { unit, lastCompleteYear: year, trend } = variable;

  if (!variable.available) {
    return (
      <Card style={styles.card}>
        <Text variant="heading">{label}</Text>
        <Text variant="caption" muted>
          {unavailableMessage(variable)}
        </Text>
      </Card>
    );
  }

  // Trends are small numbers (−0.13 °C), so they get one more digit than an anomaly.
  const trendDigits = anomalyDecimals + 1;

  return (
    <Card style={styles.card}>
      <Text variant="heading">{label}</Text>
      {year ? (
        <>
          <DetailRow
            label={`Year ${year.year}`}
            value={`${formatMetric(
              year.value,
              decimals,
              unit
            )} (${formatAnomaly(
              year.anomaly,
              anomalyDecimals,
              unit
            )} vs ${baseline})`}
          />
          <DetailRow
            label="Highest month"
            value={`${formatMonthNumber(year.highest.month)} · ${formatMetric(
              year.highest.value,
              decimals,
              unit
            )}`}
          />
          <DetailRow
            label="Lowest month"
            value={`${formatMonthNumber(year.lowest.month)} · ${formatMetric(
              year.lowest.value,
              decimals,
              unit
            )}`}
          />
        </>
      ) : (
        <Text variant="caption" muted>
          No complete year yet.
        </Text>
      )}
      {trend ? (
        <>
          <DetailRow
            label="Trend"
            value={`${formatAnomaly(
              trend.perDecade,
              trendDigits,
              unit
            )} per decade (${trend.fromYear}–${trend.toYear})`}
          />
          <Text variant="caption" muted>
            {`${trend.years} years. ${trend.method}.`}
          </Text>
        </>
      ) : (
        <Text variant="caption" muted>
          Not enough years for a trend.
        </Text>
      )}
    </Card>
  );
}
