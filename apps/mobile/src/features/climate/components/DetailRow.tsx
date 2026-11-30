import { View } from 'react-native';

import { Text } from '@repo/ui';

import { useStyles } from './DetailRow.styles';

type DetailRowProps = {
  label: string;
  value: string;
};

// A muted label on the left, the value on the right. Used for facts and for provenance.
export function DetailRow({ label, value }: DetailRowProps) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Text variant="caption" muted style={styles.label}>
        {label}
      </Text>
      <Text variant="caption" style={styles.value}>
        {value}
      </Text>
    </View>
  );
}
