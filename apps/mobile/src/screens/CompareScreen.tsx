import { useState } from 'react';

import { ScrollView, View } from 'react-native';

import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chip, ErrorState, LoadingState, Text } from '@repo/ui';
import { ApiError } from '~/api/errorMapper';
import { VARIABLE_META } from '~/features/climate/present';
import {
  COMPARE_CHIPS,
  DEFAULT_COMPARE_CHIP,
  compareRange,
} from '~/features/comparison/comparePeriod';
import { ComparisonResult } from '~/features/comparison/components/ComparisonResult';
import { IncompatibleNotice } from '~/features/comparison/components/IncompatibleNotice';
import { PlacePickerSheet } from '~/features/comparison/components/PlacePickerSheet';
import { PlaceSlot } from '~/features/comparison/components/PlaceSlot';
import { PLACE_COLORS } from '~/features/comparison/present';
import { useCompareQuery } from '~/features/comparison/queries';
import {
  COMPARE_VARIABLES,
  type CompareParams,
  type CompareVariable,
} from '~/features/comparison/types';
import type { Location } from '~/features/locations/types';
import type { RootStackParamList } from '~/navigation/types';

import { useStyles } from './CompareScreen.styles';

export type CompareScreenProps = NativeStackScreenProps<
  RootStackParamList,
  'Compare'
>;

type Slot = 'first' | 'second';

export default function CompareScreen({ route }: CompareScreenProps) {
  const styles = useStyles();
  const [first, setFirst] = useState<Location | null>(
    route.params?.first ?? null
  );
  const [second, setSecond] = useState<Location | null>(null);
  const [variable, setVariable] = useState<CompareVariable>('temperature');
  const [chip, setChip] = useState(DEFAULT_COMPARE_CHIP);
  const [picking, setPicking] = useState<Slot | null>(null);

  const { from, to } = compareRange(chip, new Date().getUTCFullYear());
  // Nothing is asked until both places are chosen.
  const params: CompareParams | null =
    first && second
      ? { locationIds: [first.id, second.id], variable, from, to }
      : null;
  const query = useCompareQuery(params);

  const choose = (location: Location) => {
    if (picking === 'first') {
      setFirst(location);
    } else {
      setSecond(location);
    }
    setPicking(null);
  };

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <View style={styles.section}>
          <View style={styles.slots}>
            <PlaceSlot
              label="First place"
              place={first}
              color={PLACE_COLORS.first}
              onPress={() => setPicking('first')}
            />
            <Text variant="caption" muted>
              VS
            </Text>
            <PlaceSlot
              label="Second place"
              place={second}
              color={PLACE_COLORS.second}
              onPress={() => setPicking('second')}
            />
          </View>

          <View style={styles.row} accessibilityRole="tablist">
            {COMPARE_VARIABLES.map(name => (
              <Chip
                key={name}
                label={VARIABLE_META[name].label}
                selected={variable === name}
                onPress={() => setVariable(name)}
              />
            ))}
          </View>
          <View style={styles.row}>
            {COMPARE_CHIPS.map(option => (
              <Chip
                key={option}
                label={option}
                selected={chip === option}
                onPress={() => setChip(option)}
              />
            ))}
          </View>

          {params === null ? (
            <Text variant="body" muted>
              {first
                ? `Choose a second place to compare with ${first.name}.`
                : 'Choose two places to compare their climate.'}
            </Text>
          ) : null}

          {params !== null && query.isPending ? (
            <LoadingState message="Comparing…" />
          ) : null}

          {params !== null && query.isError ? (
            <CompareError error={query.error} onRetry={query.refetch} />
          ) : null}

          {params !== null && query.data ? (
            <>
              {query.isPlaceholderData ? (
                <Text variant="caption" muted>
                  Updating…
                </Text>
              ) : null}
              <ComparisonResult comparison={query.data} />
            </>
          ) : null}
        </View>
      </ScrollView>

      {picking ? (
        <PlacePickerSheet
          title={
            picking === 'first'
              ? 'Choose the first place'
              : 'Choose the second place'
          }
          excludeId={(picking === 'first' ? second : first)?.id ?? null}
          onSelect={choose}
          onClose={() => setPicking(null)}
        />
      ) : null}
    </SafeAreaView>
  );
}

type CompareErrorProps = {
  error: Error;
  onRetry: () => unknown;
};

// A 422 is the server saying these two cannot be compared fairly: list its reasons and do not
// offer a retry, because asking again gives the same answer. Anything else may be temporary.
function CompareError({ error, onRetry }: CompareErrorProps) {
  if (error instanceof ApiError && error.status === 422) {
    const reasons = error.details?.map(detail => detail.message) ?? [
      error.message,
    ];
    return <IncompatibleNotice reasons={reasons} />;
  }
  return (
    <ErrorState
      message={error.message}
      onRetry={() => {
        onRetry();
      }}
    />
  );
}
