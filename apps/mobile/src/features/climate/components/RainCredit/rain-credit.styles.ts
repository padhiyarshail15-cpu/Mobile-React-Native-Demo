import { StyleSheet } from 'react-native';

import { colors, spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    links: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      columnGap: spacing.lg,
    },
    // At least 44 pt high, so each link is easy to tap.
    link: {
      minHeight: 44,
      justifyContent: 'center',
    },
    linkText: {
      color: colors.primary,
      textDecorationLine: 'underline',
    },
  });
}
