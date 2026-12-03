import { StyleSheet } from 'react-native';

import { colors, radius, spacing } from '@repo/ui';

const SIZE = 34;

export function useStyles() {
  return StyleSheet.create({
    base: {
      minWidth: SIZE,
      height: SIZE,
      paddingHorizontal: spacing.xs,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: colors.text,
    },
    // A city is a circle.
    city: {
      borderRadius: radius.pill,
    },
    // A state, district or country is one point for a larger area, so it is a rounded square.
    area: {
      borderRadius: 6,
    },
    label: {
      fontSize: 12,
      lineHeight: 16,
    },
  });
}
