import { View } from 'react-native';

import { Card, Text } from '@repo/ui';

import { formatYearMonth } from '../format';
import {
  VARIABLE_META,
  formatBaselineValue,
  formatCurrentAnomaly,
  formatCurrentValue,
  unavailableMessage,
} from '../present';
import { CLIMATE_VARIABLES } from '../types';
import type { ClimateIndicators, VariableIndicator } from '../types';

import { DetailRow } from './DetailRow';
import { useStyles } from './DetailsTabs.styles';
import { SourceBadge } from './SourceBadge';

type MetricsTabProps = {
  data: ClimateIndicators;
};

export function MetricsTab({ data }: MetricsTabProps) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      {CLIMATE_VARIABLES.map(name => (
        <VariableMetrics key={name} variable={data.variables[name]} />
      ))}
    </View>
  );
}

type VariableMetricsProps = {
  variable: VariableIndicator;
};

// The numbers for one variable, with the source panel directly under them.
function VariableMetrics({ variable }: VariableMetricsProps) {
  const styles = useStyles();
  const { label } = VARIABLE_META[variable.variable];
  const { current, baseline } = variable;

  return (
    <View style={styles.section}>
      <Card style={styles.card}>
        <Text variant="heading">{label}</Text>
        {variable.available ? (
          <>
            <DetailRow
              label={current ? current.label : 'Current'}
              value={`${formatCurrentValue(
                variable
              )}, anomaly ${formatCurrentAnomaly(variable)}`}
            />
            <DetailRow
              label="Baseline"
              value={`${formatBaselineValue(variable)}${
                baseline ? ` (${baseline.period})` : ''
              }`}
            />
            <DetailRow
              label="Data from"
              value={`${formatYearMonth(
                variable.firstMonth
              )} – ${formatYearMonth(variable.latestMonth)}`}
            />
          </>
        ) : (
          <Text variant="caption" muted>
            {unavailableMessage(variable)}
          </Text>
        )}
      </Card>
      {variable.provenance ? (
        <SourceBadge
          provenance={variable.provenance}
          title={`Source · ${label}`}
        />
      ) : null}
    </View>
  );
}
