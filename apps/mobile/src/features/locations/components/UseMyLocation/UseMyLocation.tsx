import { ActivityIndicator, Pressable, View } from 'react-native';

import { LocateFixed } from 'lucide-react-native';

import { Icon, Text, colors } from '@repo/ui';

import type { Location } from '../../types';
import { useMyLocation, type MyLocationStatus } from '../../useMyLocation';

import { useStyles } from './use-my-location.styles';

// What the user reads for each outcome. null means nothing to say.
export function describeStatus(status: MyLocationStatus): string | null {
  switch (status.kind) {
    case 'idle':
      return null;
    case 'locating':
      return 'Finding your location…';
    case 'denied':
      return 'Location access is off. Turn it on in Settings, or search for a place instead.';
    case 'unavailable':
      return "Couldn't get your location. Try again, or search for a place instead.";
    case 'unsupported':
      return `${status.message}. Try searching for a place instead.`;
    case 'error':
      return status.message;
  }
}

type UseMyLocationProps = {
  onFound: (location: Location) => void;
};

export function UseMyLocation({ onFound }: UseMyLocationProps) {
  const styles = useStyles();
  const { status, locate } = useMyLocation(onFound);
  const message = describeStatus(status);

  const locating = status.kind === 'locating';

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Use my location"
        accessibilityHint="Finds the nearest supported place to you"
        accessibilityState={{ busy: locating, disabled: locating }}
        disabled={locating}
        onPress={locate}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        {locating ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <Icon icon={LocateFixed} color={colors.primary} />
        )}
        <View style={styles.texts}>
          <Text variant="body" style={styles.title}>
            Use my location
          </Text>
          <Text variant="caption" muted>
            Finds the nearest place with climate data
          </Text>
        </View>
      </Pressable>
      {message ? (
        <Text variant="caption" muted accessibilityLiveRegion="polite">
          {message}
        </Text>
      ) : null}
    </View>
  );
}
