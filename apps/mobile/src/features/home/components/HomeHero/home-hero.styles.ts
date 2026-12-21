import { StyleSheet } from 'react-native';

import { colors, fonts, spacing } from '@repo/ui';

import { textShadow } from '../textShadow';

export function useStyles() {
  return StyleSheet.create({
    container: {
      gap: spacing.md,
    },
    headline: {
      fontFamily: fonts.bold,
      fontSize: 28,
      lineHeight: 34,
      color: colors.onDark,
      // Wraps after "your", as in the design.
      maxWidth: 260,
      ...textShadow,
    },
    subtitle: {
      fontFamily: fonts.regular,
      fontSize: 16,
      lineHeight: 22,
      color: colors.onDark,
      maxWidth: 300,
      ...textShadow,
    },
  });
}
