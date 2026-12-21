import { StyleSheet } from 'react-native';

import { colors, fonts, radius, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.md,
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radius.md,
    },
    pressed: {
      backgroundColor: colors.surface,
    },
    texts: {
      flex: 1,
      gap: spacing.xs / 2,
    },
    name: {
      fontFamily: fonts.semibold,
    },
    plain: {
      fontFamily: fonts.regular,
    },
    match: {
      fontFamily: fonts.bold,
    },
  });
}
