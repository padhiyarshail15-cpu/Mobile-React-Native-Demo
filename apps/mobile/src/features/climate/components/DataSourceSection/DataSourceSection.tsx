import { Linking, View } from 'react-native';

import { Card, Chip, Text } from '@repo/ui';

import { formatDate } from '../../format';
import { dataSources } from '../../metricDetails';
import type { HistoryVariableResult } from '../../types';
import { DetailRow } from '../DetailRow';
import { useStyles } from '../DetailsTabs.styles';
import { RainCredit } from '../RainCredit/RainCredit';

type DataSourceSectionProps = {
  results: HistoryVariableResult[];
};

// Who supplied the numbers and when ClimateLens last fetched them.
export function DataSourceSection({ results }: DataSourceSectionProps) {
  const styles = useStyles();
  const hasRain = results.some(
    ({ variable, available }) => variable === 'precipitation' && available
  );

  return (
    <Card style={styles.card}>
      <Text variant="heading">Data sources</Text>
      {dataSources(results).map(source => (
        <View key={`${source.name}|${source.url}`} style={styles.card}>
          <Text variant="body">{source.name}</Text>
          <Text variant="caption" muted>
            {`${source.variables.join(', ')} · ${source.dataTypes.join(', ')}`}
          </Text>
          <DetailRow
            label="Last updated"
            value={formatDate(source.retrievedAt)}
          />
          <Chip
            label={`Open ${source.name} website`}
            onPress={() => {
              Linking.openURL(source.url).catch(() => undefined);
            }}
            accessibilityHint="Opens the data source in the browser"
          />
        </View>
      ))}
      {hasRain ? <RainCredit /> : null}
    </Card>
  );
}
