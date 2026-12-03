import { ScrollView, View } from 'react-native';

import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Card,
  Chip,
  DataUnavailable,
  EmptyState,
  ErrorState,
  Header,
  LoadingState,
  Text,
} from '@repo/ui';
import { FEATURES } from '~/config/features';
import { ClimateCard } from '~/features/climate/components/ClimateCard';
import { VariableTile } from '~/features/climate/components/VariableTile';
import { sourceLines, unavailableMessage } from '~/features/climate/present';
import { useClimateSummaryQuery } from '~/features/climate/queries';
import type { ClimateSummary } from '~/features/climate/types';
import { QuickActions } from '~/features/home/components/QuickActions';
import { SavedPlaces } from '~/features/locations/components/SavedPlaces';
import { formatPlace } from '~/features/locations/format';
import { useSavedStore } from '~/features/locations/savedStore';
import { useSelectedLocationStore } from '~/features/locations/selectedLocationStore';
import { LOCATION_LEVEL_LABELS } from '~/features/locations/types';
import type { MainTabParamList, RootStackParamList } from '~/navigation/types';

import { useStyles } from './HomeScreen.styles';

export type HomeScreenProps = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Home'>,
  NativeStackScreenProps<RootStackParamList>
>;

export default function HomeScreen({ navigation }: HomeScreenProps) {
  const styles = useStyles();
  const selected = useSelectedLocationStore(store => store.selected);
  const select = useSelectedLocationStore(store => store.select);
  const saved = useSavedStore(store => store.saved);
  const summary = useClimateSummaryQuery(selected?.id ?? null);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Header
          title="ClimateLens"
          subtitle={selected ? formatPlace(selected) : 'No location selected'}
          right={
            <Chip
              label="Change"
              onPress={() => navigation.navigate('Explore')}
              accessibilityHint="Opens Explore to choose a location"
            />
          }
        />

        {selected ? (
          <Text variant="caption" muted>
            {[
              LOCATION_LEVEL_LABELS[selected.level],
              selected.representativeNote,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        ) : null}

        <SavedPlaces
          places={saved}
          selectedId={selected?.id ?? null}
          onSelect={select}
        />

        {selected === null ? (
          <EmptyState
            title="Choose a location"
            message="Pick a place to see how its climate compares with 1991–2020."
            action={{
              label: 'Explore locations',
              onPress: () => navigation.navigate('Explore'),
            }}
          />
        ) : null}

        {selected && summary.isPending ? <LoadingState /> : null}

        {selected && summary.isError ? (
          <ErrorState
            message={summary.error.message}
            onRetry={() => {
              summary.refetch();
            }}
          />
        ) : null}

        {selected && summary.data ? (
          <HomeContent
            data={summary.data}
            onAskAi={() => navigation.navigate('AskAi')}
            onOpenDetails={() =>
              navigation.navigate('LocationDetails', { location: selected })
            }
            onOpenHistory={() =>
              navigation.navigate('LocationDetails', {
                location: selected,
                initialTab: 'history',
              })
            }
            onCompare={() =>
              navigation.navigate('Compare', { first: selected })
            }
            onOpenMap={
              FEATURES.map ? () => navigation.navigate('ClimateMap') : undefined
            }
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

type HomeContentProps = {
  data: ClimateSummary;
  onAskAi: () => void;
  onOpenDetails: () => void;
  onOpenHistory: () => void;
  onCompare: () => void;
  onOpenMap?: () => void;
};

function HomeContent({
  data,
  onAskAi,
  onOpenDetails,
  onOpenHistory,
  onCompare,
  onOpenMap,
}: HomeContentProps) {
  const styles = useStyles();
  const { variables, baseline } = data;
  const temperature = variables.temperature;

  return (
    <View style={styles.section}>
      {temperature.available && temperature.current ? (
        <ClimateCard temperature={temperature} baseline={baseline.period} />
      ) : (
        <DataUnavailable
          title="Temperature not available"
          message={unavailableMessage(temperature)}
        />
      )}

      <View style={styles.tiles}>
        <VariableTile
          variable={variables.humidity}
          baseline={baseline.period}
        />
        <VariableTile
          variable={variables.precipitation}
          baseline={baseline.period}
        />
        <VariableTile variable={variables.solar} baseline={baseline.period} />
      </View>

      <Card style={styles.insight}>
        <Text variant="heading">Climate Insight</Text>
        <Text variant="body" muted>
          {data.insight ?? 'Unavailable'}
        </Text>
      </Card>

      <QuickActions
        onAskAi={onAskAi}
        onOpenDetails={onOpenDetails}
        onOpenHistory={onOpenHistory}
        onCompare={onCompare}
        onOpenMap={onOpenMap}
      />

      {sourceLines(data).map(line => (
        <Text key={line} variant="caption" muted>
          {line}
        </Text>
      ))}
    </View>
  );
}
