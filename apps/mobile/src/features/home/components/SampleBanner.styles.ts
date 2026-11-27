import { StyleSheet } from 'react-native';

import { fonts, radius, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    banner: {
      backgroundColor: '#FEF3C7',
      borderRadius: radius.sm,
      padding: spacing.sm,
      gap: spacing.xs,
    },
    label: {
      color: '#92400E',
      fontFamily: fonts.semibold,
    },
    message: {
      color: '#92400E',
    },
  });
}
