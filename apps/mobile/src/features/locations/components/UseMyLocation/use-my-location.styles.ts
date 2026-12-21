import { StyleSheet } from 'react-native';

import { colors, fonts, radius, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    container: {
      gap: spacing.xs,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: 48,
      padding: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
    },
    pressed: {
      opacity: 0.8,
    },
    texts: {
      flex: 1,
    },
    title: {
      color: colors.primary,
      fontFamily: fonts.semibold,
    },
  });
}
