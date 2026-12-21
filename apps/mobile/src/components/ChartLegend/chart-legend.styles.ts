import { StyleSheet } from 'react-native';

import { radius, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    legend: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      columnGap: spacing.lg,
      rowGap: spacing.xs,
    },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    dot: {
      width: 10,
      height: 10,
      borderRadius: radius.pill,
    },
  });
}
