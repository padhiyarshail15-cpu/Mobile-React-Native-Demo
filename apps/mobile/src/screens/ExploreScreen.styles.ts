import { StyleSheet } from 'react-native';

import { colors, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      paddingTop: spacing.sm,
      paddingBottom: spacing.xxl,
      gap: spacing.sm,
    },
    sections: {
      gap: spacing.xl,
    },
    resultsTitle: {
      gap: spacing.sm,
    },
    // Applied per section, because the Popular cards scroll from edge to edge.
    padded: {
      paddingHorizontal: spacing.lg,
    },
  });
}
