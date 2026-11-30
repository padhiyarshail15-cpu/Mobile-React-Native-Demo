import { useState } from 'react';

import { ScrollView, View } from 'react-native';

import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chip, ErrorState, Header, LoadingState, Text } from '@repo/ui';
import { HistoryTab } from '~/features/climate/components/HistoryTab';
import { MetricsTab } from '~/features/climate/components/MetricsTab';
import { OverviewTab } from '~/features/climate/components/OverviewTab';
import { useClimateIndicatorsQuery } from '~/features/climate/queries';
import { LOCATION_LEVEL_LABELS } from '~/features/locations/types';
import type { RootStackParamList } from '~/navigation/types';

import { useStyles } from './LocationDetailsScreen.styles';

export type LocationDetailsScreenProps = NativeStackScreenProps<
  RootStackParamList,
  'LocationDetails'
>;

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'history', label: 'History' },
  { key: 'metrics', label: 'Metrics' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

export default function LocationDetailsScreen({
  route,
}: LocationDetailsScreenProps) {
  const styles = useStyles();
  const [tab, setTab] = useState<TabKey>('overview');
  const query = useClimateIndicatorsQuery(route.params.locationId);

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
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
          <View style={styles.section}>
            <Header
              title={query.data.location.name}
              subtitle={LOCATION_LEVEL_LABELS[query.data.location.level]}
            />
            {query.data.location.representativeNote ? (
              <Text variant="caption" muted>
                {query.data.location.representativeNote}
              </Text>
            ) : null}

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
            {tab === 'history' ? <HistoryTab data={query.data} /> : null}
            {tab === 'metrics' ? <MetricsTab data={query.data} /> : null}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
