import { StyleSheet } from 'react-native';

import { fonts, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    container: {
      gap: spacing.sm,
    },
    value: {
      fontFamily: fonts.semibold,
    },
    extremeValue: {
      fontFamily: fonts.bold,
    },
    // Turned upright when a number is wider than its bar. It reads from the bar outwards.
    upright: {
      transform: [{ rotate: '-90deg' }],
    },
    uprightAbove: {
      textAlign: 'left',
    },
    uprightBelow: {
      textAlign: 'right',
    },
  });
}
