import { StyleSheet } from 'react-native';

import { spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    content: {
      padding: spacing.lg,
      gap: spacing.md,
    },
  });
}
