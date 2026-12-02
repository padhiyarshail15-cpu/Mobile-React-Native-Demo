import { View } from 'react-native';

import { Card, Text } from '@repo/ui';

import { useStyles } from './ComparisonResult.styles';

type IncompatibleNoticeProps = {
  // The server's reasons, one sentence each.
  reasons: string[];
};

// Shown instead of a result when the server refuses (422). The comparison is never forced: the
// screen says why, and the user can change a place or the variable.
export function IncompatibleNotice({ reasons }: IncompatibleNoticeProps) {
  const styles = useStyles();
  return (
    <Card style={styles.card} accessibilityRole="alert">
      <Text variant="heading">These places can&apos;t be compared fairly</Text>
      <View style={styles.card}>
        {reasons.map(reason => (
          <Text key={reason} variant="caption">
            {`• ${reason}`}
          </Text>
        ))}
      </View>
      <Text variant="caption" muted>
        Try a different place or variable.
      </Text>
    </Card>
  );
}
