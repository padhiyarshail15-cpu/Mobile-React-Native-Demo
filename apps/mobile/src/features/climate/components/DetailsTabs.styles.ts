import { StyleSheet } from 'react-native';

import { spacing } from '@repo/ui';

// Shared by the Overview and History tabs.
export function useStyles() {
  return StyleSheet.create({
    section: {
      gap: spacing.lg,
    },
    card: {
      gap: spacing.sm,
    },
    tiles: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
  });
}
