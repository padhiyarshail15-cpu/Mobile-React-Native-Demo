import { StyleSheet } from 'react-native';

import { colors, fonts, radius, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.md,
    },
    card: {
      flexBasis: '47%',
      flexGrow: 1,
      gap: spacing.lg,
      padding: spacing.lg,
      borderRadius: radius.xl,
      backgroundColor: 'rgba(255, 255, 255, 0.94)',
      shadowColor: '#000',
      shadowOpacity: 0.08,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 2,
    },
    pressed: {
      opacity: 0.85,
    },
    disabled: {
      opacity: 0.55,
    },
    texts: {
      gap: spacing.xs,
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: 17,
      lineHeight: 22,
      color: colors.text,
    },
    subtitle: {
      fontFamily: fonts.regular,
      fontSize: 14,
      lineHeight: 19,
      color: colors.textMuted,
    },
  });
}
