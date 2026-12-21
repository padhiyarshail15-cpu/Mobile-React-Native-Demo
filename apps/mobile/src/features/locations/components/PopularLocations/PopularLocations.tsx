import { FlatList, Image, Pressable, View } from 'react-native';

import { Building2, Flame } from 'lucide-react-native';

import { ErrorState, Icon, LoadingState, Text, colors } from '@repo/ui';
import { GradientWash } from '~/components/GradientWash/GradientWash';

import { countryName, describeLocation, stateOf } from '../../format';
import { usePopularLocationsQuery } from '../../queries';
import type { Location } from '../../types';
import { SectionHeader } from '../SectionHeader/SectionHeader';

import { useStyles } from './popular-locations.styles';
import { popularPhoto } from './popular-photos';

type PopularLocationsProps = {
  onSelect: (location: Location) => void;
};

export function PopularLocations({ onSelect }: PopularLocationsProps) {
  const styles = useStyles();
  const popular = usePopularLocationsQuery();

  return (
    <View style={styles.container}>
      <View style={styles.title}>
        <SectionHeader title="Popular Locations" icon={Flame} />
      </View>
      {popular.isPending ? (
        <LoadingState message="Loading places…" />
      ) : popular.isError ? (
        <ErrorState
          message={popular.error.message}
          onRetry={() => {
            popular.refetch();
          }}
        />
      ) : (
        <FlatList<Location>
          horizontal
          data={popular.data}
          keyExtractor={place => String(place.id)}
          renderItem={({ item }) => (
            <PopularCard place={item} onSelect={onSelect} />
          )}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.cards}
          keyboardShouldPersistTaps="handled"
        />
      )}
    </View>
  );
}

type PopularCardProps = {
  place: Location;
  onSelect: (location: Location) => void;
};

function PopularCard({ place, onSelect }: PopularCardProps) {
  const styles = useStyles();
  const photo = popularPhoto(place);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${place.name}, ${describeLocation(place)}`}
      onPress={() => onSelect(place)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      {photo ? (
        <Image
          source={photo}
          style={styles.photo}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
      ) : (
        <View style={styles.placeholder}>
          <Icon icon={Building2} size={40} color={colors.mint} />
        </View>
      )}
      <GradientWash
        id={`popular${place.id}-`}
        washes={[
          {
            x1: 0,
            y1: 0,
            x2: 0,
            y2: 1,
            stops: [
              { offset: 0.4, color: colors.hero, opacity: 0 },
              { offset: 0.75, color: colors.hero, opacity: 0.75 },
              { offset: 1, color: colors.hero, opacity: 0.95 },
            ],
          },
        ]}
      />
      <View style={styles.texts}>
        <Text variant="body" numberOfLines={1} style={styles.name}>
          {place.name}
        </Text>
        <Text variant="caption" numberOfLines={1} style={styles.state}>
          {stateOf(place) ?? countryName(place.countryCode)}
        </Text>
      </View>
    </Pressable>
  );
}
