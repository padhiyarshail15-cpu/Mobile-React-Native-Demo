import { StyleSheet } from 'react-native';

import { colors, radius, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    container: {
      gap: spacing.sm,
    },
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: spacing.sm,
    },
    input: {
      minWidth: 96,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.sm,
      backgroundColor: colors.card,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      color: colors.text,
    },
    error: {
      color: colors.danger,
    },
  });
}
