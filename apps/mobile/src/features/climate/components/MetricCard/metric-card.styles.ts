import { StyleSheet } from 'react-native';

import { colors, radius, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    card: {
      gap: spacing.md,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: 44,
    },
    dot: {
      width: 10,
      height: 10,
      borderRadius: radius.pill,
    },
    title: {
      flex: 1,
    },
    body: {
      gap: spacing.md,
    },
    source: {
      gap: spacing.xs,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
    },
    // The two averages sit together in a tinted box, so they are easy to compare.
    amounts: {
      gap: spacing.sm,
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
    },
  });
}
