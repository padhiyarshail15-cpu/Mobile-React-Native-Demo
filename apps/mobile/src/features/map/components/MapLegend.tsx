import { View } from 'react-native';

import { Card, Text } from '@repo/ui';

import { ANOMALY_BINS, markerYears } from '../mapScale';
import type { MapMarkers } from '../types';

import { useStyles } from './MapLegend.styles';

type MapLegendProps = {
  data: MapMarkers;
};

// Says what the colours and shapes mean, which year they are for, and how coarse the numbers are.
export function MapLegend({ data }: MapLegendProps) {
  const styles = useStyles();
  const last = ANOMALY_BINS.length - 1;

  return (
    <Card style={styles.card} accessibilityLabel="Map legend">
      <Text variant="caption">
        {`Difference from each place's ${data.baseline.period} average, in ${
          data.unit
        }, for ${markerYears(data.markers)}`}
      </Text>
      <View style={styles.bar}>
        {ANOMALY_BINS.map((bin, index) => (
          <View key={bin.centre} style={styles.step}>
            <View
              testID="legend-swatch"
              style={[
                styles.swatch,
                { backgroundColor: bin.color },
                index === 0 && styles.first,
                index === last && styles.last,
              ]}
            />
            <Text variant="caption" muted>
              {bin.label}
            </Text>
          </View>
        ))}
      </View>
      <View style={styles.shapes}>
        <View style={styles.shape}>
          <View style={styles.circle} />
          <Text variant="caption" muted>
            City
          </Text>
        </View>
        <View style={styles.shape}>
          <View style={styles.square} />
          <Text variant="caption" muted>
            One point for a state, district or country
          </Text>
        </View>
      </View>
      {data.resolution ? (
        <Text variant="caption" muted>
          {`Each value is an average over a ${data.resolution}.`}
        </Text>
      ) : null}
    </Card>
  );
}
