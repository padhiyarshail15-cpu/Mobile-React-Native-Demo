import { StyleSheet } from 'react-native';

import { colors, fonts, radius, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    section: {
      gap: spacing.lg,
    },
    card: {
      gap: spacing.sm,
    },
    cards: {
      flexDirection: 'row',
      gap: spacing.md,
    },
    summary: {
      flex: 1,
      gap: spacing.sm,
    },
    placeName: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    dot: {
      width: 10,
      height: 10,
      borderRadius: radius.pill,
    },
    name: {
      flexShrink: 1,
      fontFamily: fonts.semibold,
    },
    value: {
      fontFamily: fonts.semibold,
    },
    highlight: {
      fontFamily: fonts.bold,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
    },
  });
}
