import { StyleSheet } from 'react-native';

import { colors, fonts, radius, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    container: {
      gap: spacing.sm,
    },
    title: {
      paddingHorizontal: spacing.lg,
    },
    cards: {
      paddingHorizontal: spacing.lg,
      gap: spacing.md,
    },
    card: {
      width: 140,
      height: 168,
      borderRadius: radius.lg,
      overflow: 'hidden',
      justifyContent: 'flex-end',
      backgroundColor: colors.primary,
    },
    pressed: {
      opacity: 0.85,
    },
    photo: {
      ...StyleSheet.absoluteFill,
      width: '100%',
      height: '100%',
    },
    placeholder: {
      ...StyleSheet.absoluteFill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    texts: {
      padding: spacing.md,
    },
    name: {
      color: colors.onDark,
      fontFamily: fonts.bold,
    },
    state: {
      color: colors.onDark,
    },
  });
}
