import { StyleSheet } from 'react-native';

import { colors, radius, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    bubble: {
      borderRadius: radius.lg,
      padding: spacing.md,
      gap: spacing.sm,
    },
    user: {
      alignSelf: 'flex-end',
      maxWidth: '85%',
      backgroundColor: colors.primary,
    },
    userText: {
      color: colors.onDark,
    },
    assistant: {
      alignSelf: 'stretch',
      backgroundColor: colors.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
  });
}
