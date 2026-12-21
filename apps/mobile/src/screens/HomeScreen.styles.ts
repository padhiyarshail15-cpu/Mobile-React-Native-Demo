import { StyleSheet } from 'react-native';

import { colors, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.hero,
    },
    content: {
      paddingTop: spacing.md,
      paddingBottom: spacing.xxl,
      gap: spacing.xl,
    },
  });
}
