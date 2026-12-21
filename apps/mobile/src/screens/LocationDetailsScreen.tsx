import { useState } from 'react';

import { ScrollView, View } from 'react-native';

import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { GitCompareArrows, Heart, Share2 } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Chip,
  ErrorState,
  Header,
  IconButton,
  LoadingState,
  Text,
} from '@repo/ui';
import { HistoryTab } from '~/features/climate/components/HistoryTab/HistoryTab';
import { OverviewTab } from '~/features/climate/components/OverviewTab/OverviewTab';
import { defaultHistoryRange } from '~/features/climate/historyPeriod';
import {
  useClimateHistoryQuery,
  useClimateIndicatorsQuery,
} from '~/features/climate/queries';
import { buildShareMessage, shareClimate } from '~/features/climate/share';
import { isSaved, useSavedStore } from '~/features/locations/savedStore';
import { LOCATION_LEVEL_LABELS } from '~/features/locations/types';
import type { RootStackParamList } from '~/navigation/types';

import { useStyles } from './LocationDetailsScreen.styles';

export type LocationDetailsScreenProps = NativeStackScreenProps<
  RootStackParamList,
  'LocationDetails'
>;

// History is first and opens by default: every year against 1951–1980.
const TABS = [
  { key: 'history', label: 'History' },
  { key: 'overview', label: 'Overview' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

export default function LocationDetailsScreen({
  route,
  navigation,
}: LocationDetailsScreenProps) {
  const styles = useStyles();
  const { location, initialTab = 'history' } = route.params;
  const [tab, setTab] = useState<TabKey>(initialTab);
  const query = useClimateIndicatorsQuery(location.id);
  const saved = useSavedStore(state => isSaved(state.saved, location.id));
  const toggleSaved = useSavedStore(state => state.toggle);

  const range = defaultHistoryRange(new Date().getUTCFullYear());
  const history = useClimateHistoryQuery({
    locationId: location.id,
    from: range.from,
    to: range.to,
  });

  // Sharing needs the numbers, so the button stays off until they have loaded.
  const shareMessage = history.data ? buildShareMessage(history.data) : null;

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <Header
            title={location.name}
            subtitle={LOCATION_LEVEL_LABELS[location.level]}
            right={
              <View style={styles.actions}>
                <IconButton
                  icon={GitCompareArrows}
                  label="Compare with another place"
                  onPress={() =>
                    navigation.navigate('Compare', { first: location })
                  }
                />
                <IconButton
                  icon={Heart}
                  label={saved ? 'Remove from saved' : 'Save location'}
                  active={saved}
                  solid
                  onPress={() => toggleSaved(location)}
                />
                <IconButton
                  icon={Share2}
                  label="Share"
                  disabled={shareMessage === null}
                  onPress={() => {
                    if (shareMessage) {
                      shareClimate(shareMessage);
                    }
                  }}
                />
              </View>
            }
          />
          {location.representativeNote ? (
            <Text variant="caption" muted>
              {location.representativeNote}
            </Text>
          ) : null}

          {query.isPending ? <LoadingState /> : null}

          {query.isError ? (
            <ErrorState
              message={query.error.message}
              onRetry={() => {
                query.refetch();
              }}
            />
          ) : null}

          {query.data ? (
            <>
              <View style={styles.tabs} accessibilityRole="tablist">
                {TABS.map(({ key, label }) => (
                  <Chip
                    key={key}
                    label={label}
                    selected={tab === key}
                    onPress={() => setTab(key)}
                  />
                ))}
              </View>

              {tab === 'overview' ? <OverviewTab data={query.data} /> : null}
              {tab === 'history' ? (
                <HistoryTab
                  locationId={location.id}
                  onChooseLocation={() =>
                    navigation.navigate('MainTabs', { screen: 'Explore' })
                  }
                />
              ) : null}
            </>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
