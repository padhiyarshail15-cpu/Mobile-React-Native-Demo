import { StyleSheet } from 'react-native';

import { spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    stat: {
      flexGrow: 1,
      minWidth: '45%',
      gap: spacing.xs,
    },
  });
}
