import { StyleSheet } from 'react-native';

import { colors, fonts, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    container: {
      gap: spacing.sm,
    },
    readout: {
      fontFamily: fonts.semibold,
    },
    // Covers the year's whole column, from the labels up, so a tap anywhere on it counts.
    column: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      alignItems: 'center',
    },
    fill: {
      position: 'absolute',
      top: 0,
    },
    marker: {
      position: 'absolute',
      top: 0,
      width: 1,
      backgroundColor: colors.textMuted,
    },
    yearLabel: {
      position: 'absolute',
      bottom: 0,
      textAlign: 'center',
      color: colors.textMuted,
    },
    value: {
      textAlign: 'center',
      fontFamily: fonts.bold,
    },
    axisLabel: {
      fontSize: 11,
      color: colors.textMuted,
    },
  });
}
