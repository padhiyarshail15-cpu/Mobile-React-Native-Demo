import { View } from 'react-native';

import { Chip, Text } from '@repo/ui';

import type { Location } from '../types';

import { useStyles } from './SavedPlaces.styles';

type SavedPlacesProps = {
  places: Location[];
  selectedId: number | null;
  onSelect: (location: Location) => void;
};

// The places the user bookmarked with the heart. Tapping one makes it the selected place.
export function SavedPlaces({
  places,
  selectedId,
  onSelect,
}: SavedPlacesProps) {
  const styles = useStyles();
  if (places.length === 0) {
    return null;
  }
  return (
    <View style={styles.container}>
      <Text variant="heading">Saved places</Text>
      <View style={styles.row}>
        {places.map(place => (
          <Chip
            key={place.id}
            label={place.name}
            selected={place.id === selectedId}
            onPress={() => onSelect(place)}
            accessibilityHint="Shows this saved place on Home"
          />
        ))}
      </View>
    </View>
  );
}
