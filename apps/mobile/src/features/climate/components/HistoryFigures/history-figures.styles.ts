import { StyleSheet } from 'react-native';

import { colors, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    stats: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.md,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
    },
  });
}
