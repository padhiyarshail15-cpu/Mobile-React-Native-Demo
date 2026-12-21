import { useState } from 'react';

import { View } from 'react-native';

import { DataUnavailable, ErrorState, LoadingState, Text } from '@repo/ui';
import { useWarmingQuery } from '~/features/warming/queries';
import { temperatureRows } from '~/features/warming/temperatureRows';

import {
  DEFAULT_HISTORY_PERIOD,
  resolveHistoryRange,
} from '../../historyPeriod';
import type { HistoryPeriodSelection, HistoryRange } from '../../historyPeriod';
import { BASELINES_NOTE } from '../../historyPresent';
import { amountRows } from '../../metricDetails';
import { useClimateHistoryQuery } from '../../queries';
import { CLIMATE_VARIABLES } from '../../types';
import { DataSourceSection } from '../DataSourceSection/DataSourceSection';
import { useStyles } from '../DetailsTabs.styles';
import { HistoryPeriodControls } from '../HistoryPeriodControls/HistoryPeriodControls';
import { MetricCard } from '../MetricCard/MetricCard';

type HistoryTabProps = {
  locationId: number;
  // Offered when nothing at all is stored for this place.
  onChooseLocation: () => void;
};

// The first tab: one card per variable, comparing the chosen years with its baseline.
export function HistoryTab({ locationId, onChooseLocation }: HistoryTabProps) {
  const styles = useStyles();
  const [selection, setSelection] = useState<HistoryPeriodSelection>(
    DEFAULT_HISTORY_PERIOD
  );
  const period = resolveHistoryRange(selection, new Date().getUTCFullYear());

  return (
    <View style={styles.section}>
      <Text variant="caption" muted>
        {BASELINES_NOTE}
      </Text>
      <HistoryPeriodControls
        selection={selection}
        onChange={setSelection}
        message={period.ok ? null : period.message}
      />
      {period.ok ? (
        <HistoryCards
          locationId={locationId}
          range={period.range}
          onChooseLocation={onChooseLocation}
        />
      ) : null}
    </View>
  );
}

type HistoryCardsProps = HistoryTabProps & {
  range: HistoryRange;
};

function HistoryCards({
  locationId,
  range,
  onChooseLocation,
}: HistoryCardsProps) {
  const query = useClimateHistoryQuery({
    locationId,
    from: range.from,
    to: range.to,
  });
  const warming = useWarmingQuery(locationId);

  if (query.isError) {
    return (
      <ErrorState
        message={query.error.message}
        onRetry={() => {
          query.refetch();
        }}
      />
    );
  }
  const data = query.data;
  if (!data) {
    return <LoadingState />;
  }

  const results = CLIMATE_VARIABLES.map(name => data.variables[name]);
  const firstAvailable = results.find(result => result.available);
  if (!firstAvailable) {
    return (
      <DataUnavailable
        message="No climate data is stored for this place yet."
        action={{ label: 'Choose another location', onPress: onChooseLocation }}
      />
    );
  }

  return (
    <>
      {results.map(result => (
        <MetricCard
          key={result.variable}
          result={result}
          range={range}
          amounts={
            result.variable === 'temperature'
              ? temperatureRows(warming.data)
              : amountRows(result)
          }
          initiallyExpanded={result === firstAvailable}
        />
      ))}
      <DataSourceSection results={results} />
    </>
  );
}
