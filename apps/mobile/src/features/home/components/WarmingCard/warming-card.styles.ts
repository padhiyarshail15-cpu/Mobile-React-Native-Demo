import { StyleSheet } from 'react-native';

import { colors, fonts, radius, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    card: {
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: 'rgba(187, 247, 208, 0.35)',
      backgroundColor: colors.heroGlass,
      padding: spacing.lg,
      paddingTop: spacing.lg,
      gap: spacing.md,
      overflow: 'hidden',
    },
    photo: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    },
    photoImage: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      right: 0,
      width: '100%',
    },
    ask: {
      minHeight: 44,
      justifyContent: 'center',
      alignItems: 'center',
    },
    askText: {
      color: colors.mint,
      fontFamily: fonts.semibold,
      textDecorationLine: 'underline',
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    location: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      flexShrink: 1,
    },
    locationText: {
      fontFamily: fonts.semibold,
      fontSize: 16,
      lineHeight: 22,
      color: colors.onDark,
      flexShrink: 1,
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: 20,
      lineHeight: 26,
      color: colors.onDark,
      marginTop: spacing.xs,
    },
    titleNote: {
      fontFamily: fonts.regular,
      fontSize: 18,
      color: colors.onDarkMuted,
    },
    values: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.xs,
    },
    baseline: {
      alignItems: 'flex-start',
      gap: spacing.xs,
    },
    baselineValue: {
      fontFamily: fonts.bold,
      fontSize: 28,
      lineHeight: 34,
      color: colors.mint,
    },
    baselineUnit: {
      fontSize: 20,
      color: colors.mint,
    },
    recent: {
      alignItems: 'center',
      gap: 2,
    },
    period: {
      fontFamily: fonts.semibold,
      fontSize: 16,
      lineHeight: 20,
      color: colors.onDark,
    },
    periodsOnly: {
      fontFamily: fonts.semibold,
      fontSize: 16,
      lineHeight: 22,
      color: colors.onDark,
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: 'rgba(255, 255, 255, 0.35)',
      marginTop: spacing.xs,
    },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: radius.pill,
      backgroundColor: 'rgba(0, 0, 0, 0.28)',
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.12)',
    },
    badgeValue: {
      fontFamily: fonts.bold,
      fontSize: 26,
      lineHeight: 32,
    },
    badgeCaption: {
      flex: 1,
      fontFamily: fonts.regular,
      fontSize: 14,
      lineHeight: 18,
      color: colors.onDark,
    },
    placeholder: {
      gap: spacing.md,
    },
    placeholderValues: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.xs,
    },
    placeholderSmall: {
      width: 96,
      height: 58,
      borderRadius: radius.md,
      backgroundColor: 'rgba(255, 255, 255, 0.18)',
    },
    placeholderLarge: {
      width: 128,
      height: 80,
      borderRadius: radius.md,
      backgroundColor: 'rgba(255, 255, 255, 0.18)',
    },
    placeholderBadge: {
      height: 50,
      borderRadius: radius.pill,
      backgroundColor: 'rgba(255, 255, 255, 0.18)',
    },
    message: {
      gap: spacing.md,
      alignItems: 'flex-start',
      paddingVertical: spacing.sm,
    },
    messageText: {
      fontFamily: fonts.regular,
      fontSize: 15,
      lineHeight: 21,
      color: colors.onDarkMuted,
    },
    messageButton: {
      alignSelf: 'stretch',
    },
    retry: {
      borderColor: colors.onDark,
      backgroundColor: 'transparent',
    },
    retryLabel: {
      color: colors.onDark,
    },
  });
}
