import { StyleSheet } from 'react-native';

import { colors, fonts, radius } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    plot: {
      width: '100%',
      position: 'relative',
    },
    bar: {
      position: 'absolute',
    },
    // Rounded at the end away from the zero line, and growing from the line.
    barAbove: {
      borderTopLeftRadius: radius.sm / 2,
      borderTopRightRadius: radius.sm / 2,
      transformOrigin: 'bottom',
    },
    barBelow: {
      borderBottomLeftRadius: radius.sm / 2,
      borderBottomRightRadius: radius.sm / 2,
      transformOrigin: 'top',
    },
    values: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: 0,
    },
    // Bars that are not a highlighted extreme are faded, so the highest and lowest years stand out.
    faded: {
      opacity: 0.6,
    },
    zeroLine: {
      position: 'absolute',
      left: 0,
      right: 0,
      height: 2,
      backgroundColor: colors.text,
    },
    valueLabel: {
      position: 'absolute',
      textAlign: 'center',
    },
    yearLabel: {
      position: 'absolute',
      textAlign: 'center',
      transform: [{ rotate: '-45deg' }],
    },
    yearExtreme: {
      fontFamily: fonts.bold,
    },
  });
}
