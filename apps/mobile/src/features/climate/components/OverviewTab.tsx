import { View } from 'react-native';

import { Card, DataUnavailable, Text } from '@repo/ui';

import { unavailableMessage } from '../present';
import type { ClimateIndicators } from '../types';

import { ClimateCard } from './ClimateCard';
import { useStyles } from './DetailsTabs.styles';
import { VariableTile } from './VariableTile';

type OverviewTabProps = {
  data: ClimateIndicators;
};

export function OverviewTab({ data }: OverviewTabProps) {
  const styles = useStyles();
  const { variables, baseline } = data;
  const temperature = variables.temperature;

  return (
    <View style={styles.section}>
      {temperature.available && temperature.current ? (
        <ClimateCard temperature={temperature} baseline={baseline.period} />
      ) : (
        <DataUnavailable
          title="Temperature not available"
          message={unavailableMessage(temperature)}
        />
      )}

      <Card style={styles.card}>
        <Text variant="heading">Climate Insight</Text>
        <Text variant="body" muted>
          {data.insight ?? 'Unavailable'}
        </Text>
      </Card>

      <View style={styles.tiles}>
        <VariableTile
          variable={variables.precipitation}
          baseline={baseline.period}
          withAnomaly
        />
        <VariableTile
          variable={variables.humidity}
          baseline={baseline.period}
          withAnomaly
        />
      </View>
      <View style={styles.tiles}>
        <VariableTile
          variable={variables.wind}
          baseline={baseline.period}
          withAnomaly
        />
        <VariableTile
          variable={variables.solar}
          baseline={baseline.period}
          withAnomaly
        />
      </View>
    </View>
  );
}
