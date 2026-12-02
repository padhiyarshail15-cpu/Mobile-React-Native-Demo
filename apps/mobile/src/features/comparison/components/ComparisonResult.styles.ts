import { StyleSheet } from 'react-native';

import { spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    section: {
      gap: spacing.lg,
    },
    card: {
      gap: spacing.sm,
    },
    cards: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    summary: {
      flex: 1,
      gap: spacing.xs,
    },
    swatch: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    dot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
  });
}
