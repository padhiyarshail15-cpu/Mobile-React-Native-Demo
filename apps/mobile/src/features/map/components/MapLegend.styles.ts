import { StyleSheet } from 'react-native';

import { colors, radius, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    card: {
      gap: spacing.sm,
    },
    bar: {
      flexDirection: 'row',
    },
    step: {
      flex: 1,
      alignItems: 'center',
      gap: spacing.xs,
    },
    swatch: {
      alignSelf: 'stretch',
      height: 14,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.textMuted,
    },
    first: {
      borderTopLeftRadius: radius.sm,
      borderBottomLeftRadius: radius.sm,
    },
    last: {
      borderTopRightRadius: radius.sm,
      borderBottomRightRadius: radius.sm,
    },
    shapes: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    shape: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    circle: {
      width: 12,
      height: 12,
      borderRadius: radius.pill,
      borderWidth: 2,
      borderColor: colors.text,
    },
    square: {
      width: 12,
      height: 12,
      borderRadius: 3,
      borderWidth: 2,
      borderColor: colors.text,
    },
  });
}
