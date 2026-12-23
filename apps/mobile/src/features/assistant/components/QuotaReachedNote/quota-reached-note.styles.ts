import { StyleSheet } from 'react-native';

import { colors, fonts, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    note: {
      gap: spacing.xs,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      backgroundColor: colors.surface,
    },
    title: {
      fontFamily: fonts.semibold,
    },
  });
}
