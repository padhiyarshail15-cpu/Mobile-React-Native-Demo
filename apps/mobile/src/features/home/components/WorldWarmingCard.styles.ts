import { StyleSheet } from 'react-native';

import { colors, fonts, radius, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    card: {
      gap: spacing.md,
      padding: spacing.lg,
      borderRadius: radius.xl,
      backgroundColor: 'rgba(255, 255, 255, 0.96)',
      shadowColor: '#000',
      shadowOpacity: 0.08,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 2,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    title: {
      flex: 1,
      fontFamily: fonts.bold,
      fontSize: 18,
      lineHeight: 23,
      color: colors.text,
    },
    titleNote: {
      fontFamily: fonts.regular,
      fontSize: 15,
      color: colors.textMuted,
    },
    values: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      gap: spacing.md,
    },
    latest: {
      fontFamily: fonts.bold,
      fontSize: 34,
      lineHeight: 40,
    },
    recent: {
      alignItems: 'flex-end',
    },
    recentValue: {
      fontFamily: fonts.bold,
      fontSize: 22,
      lineHeight: 28,
      color: colors.text,
    },
    caption: {
      fontFamily: fonts.regular,
      fontSize: 13,
      lineHeight: 18,
      color: colors.textMuted,
    },
    note: {
      fontFamily: fonts.regular,
      fontSize: 13,
      lineHeight: 18,
      color: colors.textMuted,
    },
    message: {
      gap: spacing.md,
      paddingVertical: spacing.sm,
    },
  });
}
