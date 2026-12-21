import { StyleSheet } from 'react-native';

import { spacing } from '@repo/ui';

export function useStyles() {
  return StyleSheet.create({
    // Holds the padding, so that the photo behind it can fill the whole header.
    content: {
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.lg,
      gap: spacing.lg,
    },
    photo: {
      ...StyleSheet.absoluteFill,
      width: '100%',
      height: '100%',
    },
    titleRow: {
      minHeight: 44,
      justifyContent: 'center',
    },
    title: {
      textAlign: 'center',
    },
    action: {
      position: 'absolute',
      right: 0,
    },
  });
}
