import { ActivityIndicator, View } from 'react-native';

import { Text, colors } from '@repo/ui';

import { useStyles } from './typing-indicator.styles';

export function TypingIndicator() {
  const styles = useStyles();
  return (
    <View
      style={styles.container}
      accessible
      accessibilityLabel="Checking the data and writing an answer">
      <ActivityIndicator color={colors.primary} />
      <Text variant="caption" muted>
        Checking the data…
      </Text>
    </View>
  );
}
