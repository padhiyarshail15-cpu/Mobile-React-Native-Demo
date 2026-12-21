import { View } from 'react-native';

import { Text } from '@repo/ui';

import { useStyles } from './highlight-stat.styles';

type HighlightStatProps = {
  label: string;
  value: string;
  // The colour of the value, so a warm or wet change stands out from a cool or dry one.
  color: string;
  caption?: string;
};

// One headline figure: a muted label, the value in colour, and an optional line of detail.
export function HighlightStat({
  label,
  value,
  color,
  caption,
}: HighlightStatProps) {
  const styles = useStyles();
  return (
    <View style={styles.stat}>
      <Text variant="caption" muted>
        {label}
      </Text>
      <Text variant="heading" style={{ color }}>
        {value}
      </Text>
      {caption ? (
        <Text variant="caption" muted>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}
