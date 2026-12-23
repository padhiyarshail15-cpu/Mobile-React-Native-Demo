import { View } from 'react-native';

import { Text } from '@repo/ui';

import { useStyles } from './limitations-note.styles';

type LimitationsNoteProps = {
  limitations: string[];
  sufficientEvidence: boolean;
};

export function LimitationsNote({
  limitations,
  sufficientEvidence,
}: LimitationsNoteProps) {
  const styles = useStyles();
  if (sufficientEvidence && limitations.length === 0) {
    return null;
  }

  return (
    <View style={styles.note}>
      {sufficientEvidence ? null : (
        <Text variant="caption" style={styles.warning}>
          The loaded data cannot fully answer this.
        </Text>
      )}
      {limitations.map(limitation => (
        <Text key={limitation} variant="caption" muted>
          {limitation}
        </Text>
      ))}
    </View>
  );
}
