import { View } from 'react-native';

import { Text } from '@repo/ui';

import { useStyles } from './chart-legend.styles';

type ChartLegendProps = {
  items: { name: string; color: string }[];
};

// Which colour is which place.
export function ChartLegend({ items }: ChartLegendProps) {
  const styles = useStyles();
  return (
    <View style={styles.legend}>
      {items.map(({ name, color }) => (
        <View key={name} style={styles.item}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text variant="caption">{name}</Text>
        </View>
      ))}
    </View>
  );
}
