import { StyleSheet } from 'react-native';

import { radius } from '../../theme';

export function useStyles() {
  return StyleSheet.create({
    // 44 x 44 is the smallest comfortable touch target on iOS and Android.
    base: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.pill,
    },
    pressed: {
      opacity: 0.6,
    },
    disabled: {
      opacity: 0.45,
    },
  });
}
