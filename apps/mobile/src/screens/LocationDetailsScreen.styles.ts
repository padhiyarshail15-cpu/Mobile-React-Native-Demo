import { StyleSheet } from 'react-native';

import { colors, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      padding: spacing.lg,
      paddingBottom: spacing.xxl,
    },
    section: {
      gap: spacing.lg,
    },
    tabs: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    actions: {
      flexDirection: 'row',
    },
  });
}
