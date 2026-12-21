import { useState } from 'react';

import { ScrollView, View } from 'react-native';

import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chip, ErrorState, LoadingState, Text } from '@repo/ui';
import { HistoryPeriodControls } from '~/features/climate/components/HistoryPeriodControls/HistoryPeriodControls';
import {
  DEFAULT_HISTORY_PERIOD,
  resolveHistoryRange,
} from '~/features/climate/historyPeriod';
import type { HistoryRange } from '~/features/climate/historyPeriod';
import { amountRows } from '~/features/climate/metricDetails';
import { VARIABLE_META } from '~/features/climate/present';
import { useClimateHistoryQuery } from '~/features/climate/queries';
import { CLIMATE_VARIABLES } from '~/features/climate/types';
import type { ClimateHistory, ClimateVariable } from '~/features/climate/types';
import { ComparisonResult } from '~/features/comparison/components/ComparisonResult/ComparisonResult';
import { PlacePickerSheet } from '~/features/comparison/components/PlacePickerSheet';
import { PlaceSlot } from '~/features/comparison/components/PlaceSlot/PlaceSlot';
import { PLACE_COLORS } from '~/features/comparison/present';
import type { Location } from '~/features/locations/types';
import { useWarmingQuery } from '~/features/warming/queries';
import { temperatureRows } from '~/features/warming/temperatureRows';
import type { ClimateWarming } from '~/features/warming/types';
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
  const [variable, setVariable] = useState<ClimateVariable>('temperature');
  const [selection, setSelection] = useState(DEFAULT_HISTORY_PERIOD);
  const [picking, setPicking] = useState<Slot | null>(null);

  const period = resolveHistoryRange(selection, new Date().getUTCFullYear());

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
            {CLIMATE_VARIABLES.map(name => (
              <Chip
                key={name}
                label={VARIABLE_META[name].label}
                selected={variable === name}
                onPress={() => setVariable(name)}
              />
            ))}
          </View>
          <HistoryPeriodControls
            selection={selection}
            onChange={setSelection}
            message={period.ok ? null : period.message}
          />

          {!first || !second ? (
            <Text variant="body" muted>
              {first
                ? `Choose a second place to compare with ${first.name}.`
                : 'Choose two places to compare how their climate has changed.'}
            </Text>
          ) : period.ok ? (
            <Comparison
              firstId={first.id}
              secondId={second.id}
              variable={variable}
              range={period.range}
            />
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

type ComparisonProps = {
  firstId: number;
  secondId: number;
  variable: ClimateVariable;
  range: HistoryRange;
};

// Both places' histories, the same request Location details makes, so the numbers are the same.
function Comparison({ firstId, secondId, variable, range }: ComparisonProps) {
  const { from, to } = range;
  const first = useClimateHistoryQuery({ locationId: firstId, from, to });
  const second = useClimateHistoryQuery({ locationId: secondId, from, to });
  const firstWarming = useWarmingQuery(firstId);
  const secondWarming = useWarmingQuery(secondId);

  const error = first.error ?? second.error;
  if (error) {
    return (
      <ErrorState
        message={error.message}
        onRetry={() => {
          for (const query of [first, second]) {
            if (query.isError) {
              query.refetch();
            }
          }
        }}
      />
    );
  }
  const a = first.data;
  const b = second.data;
  // While a new period loads, one place can be ahead of the other. Different years are never paired.
  if (!a || !b || a.range.from !== b.range.from || a.range.to !== b.range.to) {
    return <LoadingState message="Comparing…" />;
  }

  return (
    <>
      {first.isPlaceholderData || second.isPlaceholderData ? (
        <Text variant="caption" muted>
          Updating…
        </Text>
      ) : null}
      <ComparisonResult
        first={{ location: a.location, result: a.variables[variable] }}
        second={{ location: b.location, result: b.variables[variable] }}
        amounts={[
          placeAmounts(a, variable, firstWarming.data),
          placeAmounts(b, variable, secondWarming.data),
        ]}
      />
    </>
  );
}

function placeAmounts(
  history: ClimateHistory,
  variable: ClimateVariable,
  warming: ClimateWarming | undefined
) {
  if (variable !== 'temperature') {
    return amountRows(history.variables[variable]);
  }
  // Right after a place changes, the history can still be the previous place's.
  return warming?.location.id === history.location.id
    ? temperatureRows(warming)
    : [];
}
