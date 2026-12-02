import { ScrollView, View } from 'react-native';

import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DataUnavailable, ErrorState, Header, LoadingState } from '@repo/ui';
import { DataSourceSection } from '~/features/climate/components/DataSourceSection';
import { MetricCard } from '~/features/climate/components/MetricCard';
import { useClimateIndicatorsQuery } from '~/features/climate/queries';
import { CLIMATE_VARIABLES } from '~/features/climate/types';
import { LOCATION_LEVEL_LABELS } from '~/features/locations/types';
import type { RootStackParamList } from '~/navigation/types';

import { useStyles } from './MetricDetailsScreen.styles';

export type MetricDetailsScreenProps = NativeStackScreenProps<
  RootStackParamList,
  'MetricDetails'
>;

export default function MetricDetailsScreen({
  route,
  navigation,
}: MetricDetailsScreenProps) {
  const styles = useStyles();
  const { location } = route.params;
  // The same request Location Details made, so this opens with the data already in the cache.
  const query = useClimateIndicatorsQuery(location.id);

  const variables = query.data
    ? CLIMATE_VARIABLES.map(name => query.data.variables[name])
    : [];
  const available = variables.filter(variable => variable.available);

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <Header
            title={location.name}
            subtitle={LOCATION_LEVEL_LABELS[location.level]}
          />

          {query.isPending ? <LoadingState /> : null}

          {query.isError ? (
            <ErrorState
              message={query.error.message}
              onRetry={() => {
                query.refetch();
              }}
            />
          ) : null}

          {query.data && available.length === 0 ? (
            <DataUnavailable
              message="No climate data is stored for this place yet."
              action={{
                label: 'Choose another location',
                onPress: () =>
                  navigation.navigate('MainTabs', { screen: 'Explore' }),
              }}
            />
          ) : null}

          {query.data && available.length > 0 ? (
            <>
              {variables.map(variable => (
                <MetricCard
                  key={variable.variable}
                  locationId={location.id}
                  variable={variable}
                  initiallyExpanded={variable === available[0]}
                />
              ))}
              <DataSourceSection variables={variables} />
            </>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
