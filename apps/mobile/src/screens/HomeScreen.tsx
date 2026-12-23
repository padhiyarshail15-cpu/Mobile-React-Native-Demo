import { useEffect, useState } from 'react';

import { ScrollView, StatusBar, View } from 'react-native';

import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from '@repo/ui';
import { FEATURES } from '~/config/features';
import { dailyLifeQuestion } from '~/features/assistant/present';
import { ActionGrid } from '~/features/home/components/ActionGrid';
import { HomeAppBar } from '~/features/home/components/HomeAppBar/HomeAppBar';
import { HomeBackground } from '~/features/home/components/HomeBackground';
import { HomeHero } from '~/features/home/components/HomeHero/HomeHero';
import {
  WarmingCard,
  type WarmingCardState,
} from '~/features/home/components/WarmingCard/WarmingCard';
import { WarmingInfoSheet } from '~/features/home/components/WarmingInfoSheet';
import { useSelectedLocationStore } from '~/features/locations/selectedLocationStore';
import type { Location } from '~/features/locations/types';
import {
  presentWarming,
  warmingUnavailableMessage,
} from '~/features/warming/present';
import { useWarmingQuery } from '~/features/warming/queries';
import type { MainTabParamList, RootStackParamList } from '~/navigation/types';

import { useStyles } from './HomeScreen.styles';

export type HomeScreenProps = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Home'>,
  NativeStackScreenProps<RootStackParamList>
>;

// "Bengaluru, Karnataka", or "London, GB" when the place has no separate state.
export function shortPlace(location: Location): string {
  const region =
    location.admin1 && location.admin1 !== location.name
      ? location.admin1
      : location.countryCode;
  return [location.name, region].filter(Boolean).join(', ');
}

// White status bar icons over the dark photo, only while Home is on screen.
function useLightStatusBar(navigation: HomeScreenProps['navigation']) {
  useEffect(() => {
    const light = () => StatusBar.setBarStyle('light-content', true);
    const dark = () => StatusBar.setBarStyle('dark-content', true);
    if (navigation.isFocused()) {
      light();
    }
    const offFocus = navigation.addListener('focus', light);
    const offBlur = navigation.addListener('blur', dark);
    return () => {
      offFocus();
      offBlur();
    };
  }, [navigation]);
}

export default function HomeScreen({ navigation }: HomeScreenProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const selected = useSelectedLocationStore(store => store.selected);
  const warming = useWarmingQuery(selected?.id ?? null);
  const [localSheetOpen, setLocalSheetOpen] = useState(false);
  useLightStatusBar(navigation);

  const openExplore = () => navigation.navigate('Explore');

  let state: WarmingCardState;
  if (selected === null) {
    state = { kind: 'no-location' };
  } else if (warming.isPending) {
    state = { kind: 'loading' };
  } else if (warming.isError) {
    state = {
      kind: 'error',
      message: warming.error.message,
      onRetry: () => {
        warming.refetch();
      },
    };
  } else {
    const display = presentWarming(warming.data);
    state = display
      ? {
          kind: 'ready',
          display,
          onInfo: () => setLocalSheetOpen(true),
          onAsk: FEATURES.assistant
            ? () =>
                navigation.navigate('AskAi', {
                  prefill: dailyLifeQuestion(selected.name, display.change),
                })
            : undefined,
        }
      : {
          kind: 'unavailable',
          message: warmingUnavailableMessage(warming.data.reason),
        };
  }

  return (
    <View style={styles.container}>
      <HomeBackground />
      <HomeAppBar />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingLeft: insets.left + spacing.lg,
            paddingRight: insets.right + spacing.lg,
          },
        ]}>
        <HomeHero />
        <WarmingCard
          place={selected ? shortPlace(selected) : null}
          onChangeLocation={openExplore}
          state={state}
        />
        <ActionGrid
          hasLocation={selected !== null}
          onOpenDetails={() => {
            if (selected) {
              navigation.navigate('LocationDetails', { location: selected });
            }
          }}
          onOpenHistory={() => {
            if (selected) {
              navigation.navigate('LocationDetails', {
                location: selected,
                initialTab: 'history',
              });
            }
          }}
          onCompare={() => {
            if (selected) {
              navigation.navigate('Compare', { first: selected });
            }
          }}
          onAskAi={() => navigation.navigate('AskAi')}
        />
      </ScrollView>
      {localSheetOpen && warming.data ? (
        <WarmingInfoSheet
          warming={warming.data}
          onClose={() => setLocalSheetOpen(false)}
        />
      ) : null}
    </View>
  );
}
