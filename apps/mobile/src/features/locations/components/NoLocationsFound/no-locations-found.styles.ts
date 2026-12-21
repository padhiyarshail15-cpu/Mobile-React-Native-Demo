import { StyleSheet } from 'react-native';

import { colors, fonts, radius, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    container: {
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.xl,
      paddingVertical: spacing.xl,
    },
    badge: {
      width: 88,
      height: 88,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
    },
    center: {
      textAlign: 'center',
    },
    tips: {
      alignSelf: 'stretch',
      gap: spacing.xs,
    },
    tipsTitle: {
      fontFamily: fonts.semibold,
    },
  });
}
