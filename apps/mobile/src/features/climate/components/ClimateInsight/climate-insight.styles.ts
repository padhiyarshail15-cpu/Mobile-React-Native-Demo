import { StyleSheet } from 'react-native';

import { fonts } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    value: {
      fontFamily: fonts.bold,
    },
  });
}
