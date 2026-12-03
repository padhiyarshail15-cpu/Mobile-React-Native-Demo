import { StyleSheet } from 'react-native';

import { colors, radius, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    slot: {
      flex: 1,
      gap: spacing.xs,
      padding: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    pressed: {
      opacity: 0.7,
    },
    swatch: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    dot: {
      width: 10,
      height: 10,
      borderRadius: radius.pill,
    },
  });
}
