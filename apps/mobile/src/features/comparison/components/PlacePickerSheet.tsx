import { useState } from 'react';
import type { ReactElement } from 'react';

import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  View,
} from 'react-native';

import { Chip, EmptyState, ErrorState, LoadingState, Text } from '@repo/ui';
import { LocationRow } from '~/features/locations/components/LocationRow/LocationRow';
import { SearchInput } from '~/features/locations/components/SearchInput/SearchInput';
import {
  MIN_QUERY_LENGTH,
  SEARCH_DEBOUNCE_MS,
  isSearchActive,
  useLocationSearchQuery,
  usePopularLocationsQuery,
} from '~/features/locations/queries';
import { useSavedStore } from '~/features/locations/savedStore';
import type { Location } from '~/features/locations/types';
import { useDebouncedValue } from '~/hooks/useDebouncedValue';

import { useStyles } from './PlacePickerSheet.styles';

type PlacePickerSheetProps = {
  title: string;
  // The place already chosen in the other slot, so the same place cannot be compared with itself.
  excludeId: number | null;
  onSelect: (location: Location) => void;
  onClose: () => void;
};

// A bottom sheet to choose one place: search at the top, then the places saved with the heart,
// then Popular (or the search results). Mount it when it should open, so every opening starts
// with an empty search.
export function PlacePickerSheet({
  title,
  excludeId,
  onSelect,
  onClose,
}: PlacePickerSheetProps) {
  const styles = useStyles();
  const [text, setText] = useState('');

  const trimmed = text.trim();
  const debounced = useDebouncedValue(trimmed, SEARCH_DEBOUNCE_MS);
  const filters = {
    q: debounced.length >= MIN_QUERY_LENGTH ? debounced : undefined,
  };
  const searching = isSearchActive(filters);

  const search = useLocationSearchQuery(filters);
  const popular = usePopularLocationsQuery();
  const list = searching ? search : popular;
  const saved = useSavedStore(state => state.saved);

  const withoutOther = (places: Location[]) =>
    places.filter(place => place.id !== excludeId);
  // Saved places come first and are not repeated in the list below them.
  const savedRows = searching ? [] : withoutOther(saved);
  const savedIds = new Set(savedRows.map(place => place.id));
  const rows = withoutOther(list.data ?? []).filter(
    place => !savedIds.has(place.id)
  );
  const showShortHint = trimmed.length > 0 && trimmed.length < MIN_QUERY_LENGTH;

  const header = (
    <View style={styles.list}>
      <SearchInput value={text} onChangeText={setText} />
      {showShortHint ? (
        <Text variant="caption" muted>
          Type at least {MIN_QUERY_LENGTH} characters to search.
        </Text>
      ) : null}
      {savedRows.length > 0 ? (
        <>
          <Text variant="heading" style={styles.sectionTitle}>
            Saved places
          </Text>
          {savedRows.map(place => (
            <LocationRow key={place.id} location={place} onPress={onSelect} />
          ))}
        </>
      ) : null}
      <Text variant="heading" style={styles.sectionTitle}>
        {searching ? 'Results' : 'Popular'}
      </Text>
    </View>
  );

  let empty: ReactElement | undefined;
  if (list.isPending) {
    empty = <LoadingState message="Searching…" />;
  } else if (list.isError) {
    empty = (
      <ErrorState
        message={list.error.message}
        onRetry={() => {
          list.refetch();
        }}
      />
    );
  } else if (rows.length === 0 && (searching || savedRows.length === 0)) {
    empty = (
      <EmptyState
        title="No locations found"
        message="Check the spelling, or try a different search."
      />
    );
  }

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={styles.overlay}
        accessibilityLabel="Close place picker"
        onPress={onClose}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {/* A plain View stops taps inside the sheet from reaching the overlay. */}
          <View style={styles.sheet} onStartShouldSetResponder={() => true}>
            <View style={styles.top}>
              <Text
                variant="heading"
                accessibilityRole="header"
                style={styles.title}>
                {title}
              </Text>
              <Chip label="Close" onPress={onClose} />
            </View>
            <FlatList<Location>
              data={rows}
              keyExtractor={place => String(place.id)}
              renderItem={({ item }) => (
                <LocationRow location={item} onPress={onSelect} />
              )}
              ListHeaderComponent={header}
              ListEmptyComponent={empty}
              contentContainerStyle={styles.list}
              keyboardShouldPersistTaps="handled"
            />
          </View>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}
