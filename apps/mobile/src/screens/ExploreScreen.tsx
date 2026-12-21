import { useState } from 'react';
import type { ReactElement } from 'react';

import { FlatList, View } from 'react-native';

import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Map as MapIcon } from 'lucide-react-native';

import { ErrorState, IconButton, LoadingState, Text } from '@repo/ui';
import { FEATURES } from '~/config/features';
import { ExploreHeader } from '~/features/locations/components/ExploreHeader/ExploreHeader';
import { LocationRow } from '~/features/locations/components/LocationRow/LocationRow';
import { NoLocationsFound } from '~/features/locations/components/NoLocationsFound/NoLocationsFound';
import { PopularLocations } from '~/features/locations/components/PopularLocations/PopularLocations';
import { RecentLocations } from '~/features/locations/components/RecentLocations/RecentLocations';
import { SectionHeader } from '~/features/locations/components/SectionHeader/SectionHeader';
import { TypeFilterBar } from '~/features/locations/components/TypeFilterBar/TypeFilterBar';
import { UseMyLocation } from '~/features/locations/components/UseMyLocation/UseMyLocation';
import {
  MIN_QUERY_LENGTH,
  SEARCH_DEBOUNCE_MS,
  isSearchActive,
  useLocationSearchQuery,
} from '~/features/locations/queries';
import { useRecentsStore } from '~/features/locations/recentsStore';
import { useSelectedLocationStore } from '~/features/locations/selectedLocationStore';
import type { Location, LocationLevel } from '~/features/locations/types';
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
  const rows = searching && !search.isError ? search.data ?? [] : [];

  const showShortHint = trimmed.length > 0 && trimmed.length < MIN_QUERY_LENGTH;
  const shortHint = showShortHint ? (
    <Text variant="caption" muted style={styles.padded}>
      Type at least {MIN_QUERY_LENGTH} characters to search.
    </Text>
  ) : null;

  const places = (
    <View style={styles.sections}>
      {shortHint}
      <View style={styles.padded}>
        <UseMyLocation onFound={chooseLocation} />
      </View>
      <View style={styles.padded}>
        <RecentLocations
          places={recents}
          onSelect={chooseLocation}
          onClear={clearRecents}
        />
      </View>
      <PopularLocations onSelect={chooseLocation} />
    </View>
  );

  const resultsTitle = (
    <View style={styles.resultsTitle}>
      {shortHint}
      {rows.length > 0 ? (
        <View style={styles.padded}>
          <SectionHeader title={`Results (${rows.length})`} />
        </View>
      ) : null}
    </View>
  );

  let empty: ReactElement | undefined;
  if (searching && search.isPending) {
    empty = <LoadingState message="Searching…" />;
  } else if (searching && search.isError) {
    empty = (
      <ErrorState
        message={search.error.message}
        onRetry={() => {
          search.refetch();
        }}
      />
    );
  } else if (searching) {
    empty = <NoLocationsFound query={filters.q ?? ''} type={type} />;
  }

  return (
    <View style={styles.container}>
      <ExploreHeader
        query={text}
        onChangeQuery={setText}
        action={
          FEATURES.map ? (
            <IconButton
              icon={MapIcon}
              label="Open the climate map"
              onPress={() => navigation.navigate('ClimateMap')}
            />
          ) : undefined
        }
      />
      <TypeFilterBar selected={type} onSelect={setType} />
      <FlatList<Location>
        data={rows}
        keyExtractor={location => String(location.id)}
        renderItem={({ item }) => (
          <View style={styles.padded}>
            <LocationRow
              location={item}
              query={filters.q}
              onPress={chooseLocation}
            />
          </View>
        )}
        ListHeaderComponent={searching ? resultsTitle : places}
        ListEmptyComponent={empty}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      />
    </View>
  );
}
