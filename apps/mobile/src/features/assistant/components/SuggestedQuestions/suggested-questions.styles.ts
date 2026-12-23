import { StyleSheet } from 'react-native';

import { spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    container: {
      alignItems: 'flex-start',
      gap: spacing.sm,
    },
    chip: {
      minHeight: 44,
    },
  });
}
