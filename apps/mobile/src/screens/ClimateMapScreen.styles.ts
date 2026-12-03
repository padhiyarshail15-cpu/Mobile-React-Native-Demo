import { StyleSheet } from 'react-native';

import { colors, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    map: {
      ...StyleSheet.absoluteFill,
    },
    // These sit on top of the map. box-none lets touches pass through the empty space to the map.
    top: {
      position: 'absolute',
      top: spacing.md,
      left: spacing.lg,
      right: spacing.lg,
      flexDirection: 'row',
      gap: spacing.sm,
    },
    bottom: {
      position: 'absolute',
      left: spacing.lg,
      right: spacing.lg,
    },
  });
}
