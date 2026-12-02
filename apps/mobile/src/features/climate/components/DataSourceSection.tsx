import { Linking, View } from 'react-native';

import { Card, Chip, Text } from '@repo/ui';

import { formatDate } from '../format';
import { dataSources, lastUpdated } from '../metricDetails';
import type { VariableIndicator } from '../types';

import { DetailRow } from './DetailRow';
import { useStyles } from './DetailsTabs.styles';

type DataSourceSectionProps = {
  variables: VariableIndicator[];
};

// Who supplied the numbers and when ClimateLens last fetched them. The full source panel for
// each variable stays on the Metrics tab.
export function DataSourceSection({ variables }: DataSourceSectionProps) {
  const styles = useStyles();
  const sources = dataSources(variables);

  return (
    <Card style={styles.card}>
      <Text variant="heading">Data source</Text>
      {sources.length === 0 ? (
        <Text variant="caption" muted>
          No source yet, because no data is stored for this place.
        </Text>
      ) : (
        sources.map(source => (
          <View key={`${source.name}|${source.url}`} style={styles.card}>
            <Text variant="body">{source.name}</Text>
            <Text variant="caption" muted>
              {`${source.variables.join(', ')} · ${source.dataTypes.join(
                ', '
              )}`}
            </Text>
            <Chip
              label="Open source documentation"
              onPress={() => {
                Linking.openURL(source.url);
              }}
              accessibilityHint="Opens the data source documentation in the browser"
            />
          </View>
        ))
      )}
      <DetailRow
        label="Last updated"
        value={formatDate(lastUpdated(variables))}
      />
    </Card>
  );
}
