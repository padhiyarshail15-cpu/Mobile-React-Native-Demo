import { useState } from 'react';

import { FlatList, View } from 'react-native';

import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Map as MapIcon } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Chip,
  EmptyState,
  ErrorState,
  Header,
  IconButton,
  LoadingState,
  Text,
} from '@repo/ui';
import { FEATURES } from '~/config/features';
import { LocationRow } from '~/features/locations/components/LocationRow';
import { SearchInput } from '~/features/locations/components/SearchInput';
import { TypeFilterSheet } from '~/features/locations/components/TypeFilterSheet';
import { UseMyLocation } from '~/features/locations/components/UseMyLocation';
import {
  MIN_QUERY_LENGTH,
  SEARCH_DEBOUNCE_MS,
  isSearchActive,
  useLocationSearchQuery,
  usePopularLocationsQuery,
} from '~/features/locations/queries';
import { useRecentsStore } from '~/features/locations/recentsStore';
import { useSelectedLocationStore } from '~/features/locations/selectedLocationStore';
import {
  LOCATION_LEVEL_LABELS,
  type Location,
  type LocationLevel,
} from '~/features/locations/types';
import { useDebouncedValue } from '~/hooks/useDebouncedValue';
import type { MainTabParamList, RootStackParamList } from '~/navigation/types';

import { useStyles } from './ExploreScreen.styles';

// Kept as an export of the screen so its tests can import it from here.
export { SEARCH_DEBOUNCE_MS };

export type ExploreScreenProps = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Explore'>,
  NativeStackScreenProps<RootStackParamList>
>;

export default function ExploreScreen({ navigation }: ExploreScreenProps) {
  const styles = useStyles();
  const [text, setText] = useState('');
  const [type, setType] = useState<LocationLevel | undefined>();
  const [sheetOpen, setSheetOpen] = useState(false);

  const recents = useRecentsStore(state => state.recents);
  const addRecent = useRecentsStore(state => state.addRecent);
  const clearRecents = useRecentsStore(state => state.clearRecents);
  const select = useSelectedLocationStore(state => state.select);

  // Choosing a place selects it, remembers it, and returns to Home.
  const chooseLocation = (location: Location) => {
    select(location);
    addRecent(location);
    navigation.navigate('Home');
  };

  const trimmed = text.trim();
  const debounced = useDebouncedValue(trimmed, SEARCH_DEBOUNCE_MS);
  const filters = {
    q: debounced.length >= MIN_QUERY_LENGTH ? debounced : undefined,
    type,
  };
  const searching = isSearchActive(filters);

  const search = useLocationSearchQuery(filters);
  const popular = usePopularLocationsQuery();
  const list = searching ? search : popular;

  const showShortHint = trimmed.length > 0 && trimmed.length < MIN_QUERY_LENGTH;
  const rows = list.data ?? [];

  const header = (
    <View style={styles.header}>
      <Header
        title="Explore"
        right={
          FEATURES.map ? (
            <IconButton
              icon={MapIcon}
              label="Open the climate map"
              onPress={() => navigation.navigate('ClimateMap')}
            />
          ) : undefined
        }
      />
      <SearchInput value={text} onChangeText={setText} />
      <Chip
        label={`Type: ${type ? LOCATION_LEVEL_LABELS[type] : 'All'}`}
        selected={type !== undefined}
        onPress={() => setSheetOpen(true)}
        accessibilityHint="Opens the type filter"
      />
      <UseMyLocation onFound={chooseLocation} />
      {showShortHint ? (
        <Text variant="caption" style={styles.hint}>
          Type at least {MIN_QUERY_LENGTH} characters to search.
        </Text>
      ) : null}

      {!searching && recents.length > 0 ? (
        <View>
          <View style={styles.sectionTitle}>
            <Text variant="heading">Recent</Text>
            <Chip label="Clear" onPress={clearRecents} />
          </View>
          {recents.map(location => (
            <LocationRow
              key={location.id}
              location={location}
              onPress={chooseLocation}
            />
          ))}
        </View>
      ) : null}

      <View style={styles.sectionTitle}>
        <Text variant="heading">{searching ? 'Results' : 'Popular'}</Text>
      </View>
    </View>
  );

  let empty = null;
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
  } else if (rows.length === 0) {
    empty = (
      <EmptyState
        title="No locations found"
        message="Check the spelling, or try a different search or type filter."
      />
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <FlatList<Location>
        data={list.isError ? [] : rows}
        keyExtractor={location => String(location.id)}
        renderItem={({ item }) => (
          <LocationRow location={item} onPress={chooseLocation} />
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={empty ?? undefined}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      />
      <TypeFilterSheet
        visible={sheetOpen}
        selected={type}
        onSelect={next => {
          setType(next);
          setSheetOpen(false);
        }}
        onClose={() => setSheetOpen(false)}
      />
    </SafeAreaView>
  );
}
