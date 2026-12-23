import { View } from 'react-native';

import { Text } from '@repo/ui';
import { resetText } from '~/features/assistant/present';
import type { AssistantQuota } from '~/features/assistant/types';

import { useStyles } from './quota-reached-note.styles';

type QuotaReachedNoteProps = {
  quota: AssistantQuota;
};

// Shown in place of the input when the device has used all of today's questions.
export function QuotaReachedNote({ quota }: QuotaReachedNoteProps) {
  const styles = useStyles();
  return (
    <View style={styles.note} accessibilityRole="summary">
      <Text style={styles.title}>
        You have used your {quota.limit} questions for today.
      </Text>
      <Text variant="caption" muted>
        {resetText(quota.resetsAt)} You can still read your earlier answers.
      </Text>
    </View>
  );
}
