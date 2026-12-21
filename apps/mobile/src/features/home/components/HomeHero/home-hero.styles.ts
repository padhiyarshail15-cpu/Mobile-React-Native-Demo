import { StyleSheet } from 'react-native';

import { colors, fonts, radius, spacing } from '@repo/ui';

const textShadow = {
  textShadowColor: 'rgba(0, 0, 0, 0.35)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 6,
};

export function useStyles() {
  return StyleSheet.create({
    container: {
      gap: spacing.md,
    },
    brand: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      marginBottom: spacing.xl,
    },
    logo: {
      width: 44,
      height: 44,
      borderRadius: radius.md,
      backgroundColor: colors.leaf,
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandName: {
      fontFamily: fonts.bold,
      fontSize: 26,
      lineHeight: 32,
      color: colors.onDark,
      ...textShadow,
    },
    headline: {
      fontFamily: fonts.bold,
      fontSize: 34,
      lineHeight: 40,
      color: colors.onDark,
      // Wraps after "your", as in the design.
      maxWidth: 320,
      ...textShadow,
    },
    subtitle: {
      fontFamily: fonts.regular,
      fontSize: 17,
      lineHeight: 24,
      color: colors.onDark,
      maxWidth: 320,
      ...textShadow,
    },
  });
}
