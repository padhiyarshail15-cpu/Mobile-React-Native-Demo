import { StyleSheet } from 'react-native';

import { colors, fonts, radius, spacing } from '@repo/ui';

import { textShadow } from '../textShadow';

export function useStyles() {
  return StyleSheet.create({
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingBottom: spacing.md,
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
      fontSize: 24,
      lineHeight: 30,
      color: colors.onDark,
      ...textShadow,
    },
  });
}
