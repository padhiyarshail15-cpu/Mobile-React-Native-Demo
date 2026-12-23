import { StyleSheet } from 'react-native';

import { colors, radius, spacing, typography } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    container: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      gap: spacing.xs,
      backgroundColor: colors.card,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: spacing.sm,
    },
    input: {
      flex: 1,
      minHeight: 44,
      maxHeight: 120,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      color: colors.text,
      fontFamily: typography.body.fontFamily,
      fontSize: typography.body.fontSize,
    },
    counter: {
      alignSelf: 'flex-start',
      paddingLeft: spacing.md,
    },
    counterNearLimit: {
      color: colors.danger,
    },
  });
}
