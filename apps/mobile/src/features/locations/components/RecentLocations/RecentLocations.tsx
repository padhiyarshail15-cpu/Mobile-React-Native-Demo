import { useState } from 'react';

import { View } from 'react-native';

import { Clock } from 'lucide-react-native';

import type { Location } from '../../types';
import { LocationRow } from '../LocationRow/LocationRow';
import { SectionHeader } from '../SectionHeader/SectionHeader';

import { useStyles } from './recent-locations.styles';

// The rest wait behind "See all", so that Popular stays on the first screen.
const SHOWN_AT_FIRST = 3;

type RecentLocationsProps = {
  places: Location[];
  onSelect: (location: Location) => void;
  onClear: () => void;
};

export function RecentLocations({
  places,
  onSelect,
  onClear,
}: RecentLocationsProps) {
  const styles = useStyles();
  const [expanded, setExpanded] = useState(false);
  if (places.length === 0) {
    return null;
  }

  const toggle = {
    label: expanded ? 'See less' : 'See all',
    onPress: () => setExpanded(open => !open),
  };
  return (
    <View style={styles.container}>
      <SectionHeader
        title="Recent Locations"
        icon={Clock}
        actions={[
          ...(places.length > SHOWN_AT_FIRST ? [toggle] : []),
          { label: 'Clear', onPress: onClear },
        ]}
      />
      {(expanded ? places : places.slice(0, SHOWN_AT_FIRST)).map(place => (
        <LocationRow key={place.id} location={place} onPress={onSelect} />
      ))}
    </View>
  );
}
