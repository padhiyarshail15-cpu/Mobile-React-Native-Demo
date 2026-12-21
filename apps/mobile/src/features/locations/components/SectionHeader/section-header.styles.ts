import { StyleSheet } from 'react-native';

import { colors, fonts, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    title: {
      flex: 1,
    },
    action: {
      color: colors.primary,
      fontFamily: fonts.semibold,
    },
    actionButton: {
      paddingHorizontal: spacing.xs,
    },
  });
}
