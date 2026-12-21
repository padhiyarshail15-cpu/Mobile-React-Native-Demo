import { StyleSheet } from 'react-native';

import { radius, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    card: {
      gap: spacing.md,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    dot: {
      width: 10,
      height: 10,
      borderRadius: radius.pill,
    },
    title: {
      flex: 1,
    },
    body: {
      gap: spacing.sm,
    },
  });
}
