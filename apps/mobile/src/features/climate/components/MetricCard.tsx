import { useState } from 'react';

import { Pressable, View } from 'react-native';

import { ChevronDown, ChevronUp } from 'lucide-react-native';

import { Card, Icon, Text } from '@repo/ui';

import { formatAnomaly, formatMetric } from '../format';
import { UNIT_NOTES, VALUE_KIND, metricInsight } from '../metricDetails';
import { FIRST_YEAR } from '../periodRange';
import { VARIABLE_META, unavailableMessage } from '../present';
import { useTimeseriesQuery } from '../queries';
import type { VariableIndicator } from '../types';

import { DetailRow } from './DetailRow';
import { useStyles } from './MetricCard.styles';

type MetricCardProps = {
  locationId: number;
  variable: VariableIndicator;
  initiallyExpanded?: boolean;
};

// One variable. Collapsed it is just a title; opened it shows the last complete year, the
// lowest and highest year on record, a plain sentence, and what the unit means.
export function MetricCard({
  locationId,
  variable,
  initiallyExpanded = false,
}: MetricCardProps) {
  const styles = useStyles();
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const { label, color } = VARIABLE_META[variable.variable];

  if (!variable.available) {
    return (
      <Card style={styles.card}>
        <View style={styles.header}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text variant="heading" style={styles.title}>
            {label}
          </Text>
        </View>
        <Text variant="caption" muted>
          {unavailableMessage(variable)}
        </Text>
      </Card>
    );
  }

  return (
    <Card style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(open => !open)}
        style={styles.header}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text variant="heading" style={styles.title}>
          {label}
        </Text>
        <Icon icon={expanded ? ChevronUp : ChevronDown} />
      </Pressable>
      {expanded ? (
        <MetricBody locationId={locationId} variable={variable} />
      ) : null}
    </Card>
  );
}

type MetricBodyProps = {
  locationId: number;
  variable: VariableIndicator;
};

function MetricBody({ locationId, variable }: MetricBodyProps) {
  const styles = useStyles();
  const { decimals, anomalyDecimals } = VARIABLE_META[variable.variable];
  const { lastCompleteYear: year, baseline, unit } = variable;
  const insight = metricInsight(variable);

  return (
    <View style={styles.body}>
      {year ? (
        <>
          <Text variant="title">
            {formatMetric(year.value, decimals, unit)}
          </Text>
          <Text variant="caption" muted>
            {`${VALUE_KIND[variable.variable]} · ${year.year}`}
          </Text>
          {baseline ? (
            <DetailRow
              label={`vs ${baseline.period}`}
              value={formatAnomaly(year.anomaly, anomalyDecimals, unit)}
            />
          ) : null}
        </>
      ) : (
        <Text variant="caption" muted>
          No complete year yet.
        </Text>
      )}
      <YearlyRange locationId={locationId} variable={variable} />
      {insight ? <Text variant="caption">{insight}</Text> : null}
      <Text variant="caption" muted>
        {UNIT_NOTES[variable.variable]}
      </Text>
    </View>
  );
}

// Only mounted when the card is open, so a closed card asks the API for nothing. It uses the
// same request as History's "All", so that chart's answer is reused when it is already loaded.
function YearlyRange({ locationId, variable }: MetricBodyProps) {
  const { decimals } = VARIABLE_META[variable.variable];
  const query = useTimeseriesQuery({
    locationId,
    variable: variable.variable,
    granularity: 'year',
    from: FIRST_YEAR,
    to: new Date().getUTCFullYear(),
  });

  if (query.isError) {
    return (
      <Text variant="caption" muted>
        The yearly range could not be loaded.
      </Text>
    );
  }
  if (!query.data) {
    return (
      <Text variant="caption" muted>
        Loading yearly range…
      </Text>
    );
  }

  const { stats, unit } = query.data;
  if (!stats) {
    return (
      <Text variant="caption" muted>
        No complete years to compare yet.
      </Text>
    );
  }

  return (
    <>
      <DetailRow
        label="Min (year)"
        value={`${formatMetric(stats.min.value, decimals, unit)} · ${
          stats.min.period
        }`}
      />
      <DetailRow
        label="Max (year)"
        value={`${formatMetric(stats.max.value, decimals, unit)} · ${
          stats.max.period
        }`}
      />
      <DetailRow
        label="Range"
        value={formatMetric(stats.range, decimals, unit)}
      />
    </>
  );
}
