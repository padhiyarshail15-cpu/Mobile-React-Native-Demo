import { StyleSheet } from 'react-native';

import { colors, fonts, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    note: {
      gap: spacing.xs,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      paddingTop: spacing.sm,
    },
    warning: {
      fontFamily: fonts.semibold,
      color: colors.danger,
    },
  });
}
