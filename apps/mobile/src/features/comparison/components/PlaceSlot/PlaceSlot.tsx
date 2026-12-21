import { Pressable, View } from 'react-native';

import { Text } from '@repo/ui';
import { describeLocation } from '~/features/locations/format';
import type { Location } from '~/features/locations/types';

import { useStyles } from './place-slot.styles';

type PlaceSlotProps = {
  // "First place" / "Second place": what the slot is called for screen readers and in the picker.
  label: string;
  place: Location | null;
  // The colour of this place's bars on the chart, shown as a dot so the slot doubles as a legend.
  color: string;
  onPress: () => void;
};

// One of the two places being compared. Tap it to choose or change the place.
export function PlaceSlot({ label, place, color, onPress }: PlaceSlotProps) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        place ? `${label}: ${place.name}` : `Choose the ${label.toLowerCase()}`
      }
      accessibilityHint="Opens a list to choose a place"
      onPress={onPress}
      style={({ pressed }) => [styles.slot, pressed && styles.pressed]}>
      <View style={styles.swatch}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text variant="caption" muted>
          {label}
        </Text>
      </View>
      <Text variant="heading" numberOfLines={1}>
        {place ? place.name : 'Choose a place'}
      </Text>
      {place ? (
        <Text variant="caption" muted numberOfLines={1}>
          {describeLocation(place)}
        </Text>
      ) : null}
    </Pressable>
  );
}
