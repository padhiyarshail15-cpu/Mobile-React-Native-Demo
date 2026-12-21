import { Pressable, View } from 'react-native';

import { ChevronRight, MapPin } from 'lucide-react-native';

import { Icon, Text, colors } from '@repo/ui';

import {
  describeKind,
  describeLocation,
  splitMatch,
  stateOf,
} from '../../format';
import type { Location } from '../../types';

import { useStyles } from './location-row.styles';

type LocationRowProps = {
  location: Location;
  onPress: (location: Location) => void;
  // The search text, to show why this place was found.
  query?: string;
};

export function LocationRow({
  location,
  onPress,
  query = '',
}: LocationRowProps) {
  const styles = useStyles();
  const state = stateOf(location);

  // While searching, only the matching letters are bold.
  const highlighted = (text: string) =>
    splitMatch(text, query).map((part, index) => (
      <Text
        key={index}
        variant="body"
        style={part.match ? styles.match : undefined}>
        {part.text}
      </Text>
    ));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${location.name}, ${describeLocation(location)}`}
      onPress={() => onPress(location)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Icon icon={MapPin} color={colors.primary} active />
      <View style={styles.texts}>
        <Text variant="body" style={query ? styles.plain : styles.name}>
          <Text variant="body" style={query ? styles.plain : styles.name}>
            {query ? highlighted(location.name) : location.name}
          </Text>
          {state ? ', ' : null}
          {state && query ? highlighted(state) : state}
        </Text>
        <Text variant="caption" muted>
          {describeKind(location)}
        </Text>
        {location.representativeNote ? (
          <Text variant="caption" muted>
            {location.representativeNote}
          </Text>
        ) : null}
      </View>
      <Icon icon={ChevronRight} size={18} color={colors.textMuted} />
    </Pressable>
  );
}
