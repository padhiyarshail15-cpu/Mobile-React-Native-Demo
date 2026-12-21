import { ScrollView } from 'react-native';

import { Chip } from '@repo/ui';

import { LOCATION_LEVEL_LABELS } from '../../types';
import type { LocationLevel } from '../../types';

import { useStyles } from './type-filter-bar.styles';

const OPTIONS: { label: string; type: LocationLevel | undefined }[] = [
  { label: 'All', type: undefined },
  { label: LOCATION_LEVEL_LABELS.city, type: 'city' },
  { label: LOCATION_LEVEL_LABELS.district, type: 'district' },
  { label: LOCATION_LEVEL_LABELS.state, type: 'state' },
  { label: LOCATION_LEVEL_LABELS.country, type: 'country' },
];

type TypeFilterBarProps = {
  selected: LocationLevel | undefined;
  onSelect: (type: LocationLevel | undefined) => void;
};

// Which kind of place to list. A tap applies it at once. Scrolls when large text does not fit.
export function TypeFilterBar({ selected, onSelect }: TypeFilterBarProps) {
  const styles = useStyles();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.bar}
      contentContainerStyle={styles.chips}>
      {OPTIONS.map(({ label, type }) => (
        <Chip
          key={label}
          label={label}
          selected={selected === type}
          onPress={() => onSelect(type)}
          hitSlop={{ top: 6, bottom: 6 }}
        />
      ))}
    </ScrollView>
  );
}
