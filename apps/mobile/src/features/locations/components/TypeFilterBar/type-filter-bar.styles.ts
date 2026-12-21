import { StyleSheet } from 'react-native';

import { spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    // A ScrollView grows and shrinks by default. This one must keep the height of its chips,
    // or the list below squeezes it and cuts off the labels.
    bar: {
      flexGrow: 0,
      flexShrink: 0,
    },
    chips: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      gap: spacing.sm,
    },
  });
}
