import { View } from 'react-native';

import { Card, Text } from '@repo/ui';

import { useStyles } from './MetricTile.styles';

type MetricTileProps = {
  label: string;
  value: string;
  color: string;
  // The period the value covers, e.g. "Jan–Oct 2026".
  caption?: string;
  // A second line, e.g. the anomaly against the baseline.
  detail?: string;
  // Colours the value, e.g. warm or cool for a change.
  valueColor?: string;
};

export function MetricTile({
  label,
  value,
  color,
  caption,
  detail,
  valueColor,
}: MetricTileProps) {
  const styles = useStyles();
  return (
    <Card style={styles.tile}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text variant="caption" muted>
        {label}
      </Text>
      <Text
        variant="heading"
        style={valueColor ? { color: valueColor } : undefined}>
        {value}
      </Text>
      {caption ? (
        <Text variant="caption" muted>
          {caption}
        </Text>
      ) : null}
      {detail ? (
        <Text variant="caption" muted>
          {detail}
        </Text>
      ) : null}
    </Card>
  );
}
