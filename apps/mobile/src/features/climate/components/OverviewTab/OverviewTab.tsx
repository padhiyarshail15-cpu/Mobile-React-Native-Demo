import { View } from 'react-native';

import {
  Card,
  DataUnavailable,
  LoadingState,
  Text,
  ErrorState,
} from '@repo/ui';

import { UNAVAILABLE_LABEL, formatAnomaly } from '../../format';
import { defaultHistoryRange } from '../../historyPeriod';
import {
  BASELINES_NOTE,
  baselineLabel,
  anomalyColor,
  historyUnavailableMessage,
} from '../../historyPresent';
import { VARIABLE_META } from '../../present';
import { useClimateHistoryQuery } from '../../queries';
import type {
  ClimateIndicators,
  HistoryVariableResult,
  HistoryVariable,
} from '../../types';
import { ClimateInsight } from '../ClimateInsight/ClimateInsight';
import { useStyles as useDetailsStyles } from '../DetailsTabs.styles';
import { MetricTile } from '../MetricTile';
import { RainCredit } from '../RainCredit/RainCredit';
import { VariableTile } from '../VariableTile';

import { useStyles } from './overview-tab.styles';

type OverviewTabProps = {
  data: ClimateIndicators;
};

// The headline numbers: the last 10 full years. Temperature and rain are against 1951–1980;
// humidity, wind and solar against 1991–2020.
export function OverviewTab({ data }: OverviewTabProps) {
  const styles = useDetailsStyles();
  const ownStyles = useStyles();
  const { variables, baseline } = data;
  const range = defaultHistoryRange(new Date().getUTCFullYear());
  const rangeLabel = `${range.from}–${range.to}`;
  const history = useClimateHistoryQuery({
    locationId: data.location.id,
    from: range.from,
    to: range.to,
  });
  const historyData = history.data;
  const temperature = historyData?.variables.temperature;

  return (
    <View style={styles.section}>
      {history.isError ? (
        <ErrorState
          message={history.error.message}
          onRetry={() => {
            history.refetch();
          }}
        />
      ) : null}
      {!historyData && !history.isError ? <LoadingState /> : null}
      {temperature ? (
        <TemperatureCard result={temperature} rangeLabel={rangeLabel} />
      ) : null}

      <ClimateInsight history={historyData} loading={history.isPending} />

      <View style={styles.tiles}>
        <HistoryTile
          variable="precipitation"
          result={historyData?.variables.precipitation}
          rangeLabel={rangeLabel}
        />
        <HistoryTile
          variable="humidity"
          result={historyData?.variables.humidity}
          rangeLabel={rangeLabel}
        />
      </View>
      {historyData?.variables.precipitation.available ? <RainCredit /> : null}
      <View style={styles.tiles}>
        <VariableTile
          variable={variables.wind}
          baseline={baseline.period}
          withAnomaly
        />
        <VariableTile
          variable={variables.solar}
          baseline={baseline.period}
          withAnomaly
        />
      </View>
      <View style={ownStyles.note}>
        <Text variant="caption" muted>
          {BASELINES_NOTE}
        </Text>
      </View>
    </View>
  );
}

type TemperatureCardProps = {
  result: HistoryVariableResult;
  rangeLabel: string;
};

function TemperatureCard({ result, rangeLabel }: TemperatureCardProps) {
  const { summary, unit } = result;
  if (!result.available || !summary) {
    return (
      <DataUnavailable
        title="Temperature not available"
        message={historyUnavailableMessage(result)}
      />
    );
  }
  const value = formatAnomaly(summary.meanAnomaly, 1, unit);
  const period = baselineLabel(result);
  return (
    <Card accessibilityLabel="Temperature change">
      <Text variant="caption" muted>
        {`Average temperature · ${rangeLabel}`}
      </Text>
      <Text
        variant="title"
        style={{ color: anomalyColor('temperature', summary.meanAnomaly) }}>
        {value}
      </Text>
      <Text variant="body" muted>
        {`${value} compared with the ${period} average`}
      </Text>
      <Text variant="caption" muted>
        {`Warmest year ${summary.highest.year} (${formatAnomaly(
          summary.highest.anomaly,
          1,
          unit
        )}) · coolest year ${summary.lowest.year} (${formatAnomaly(
          summary.lowest.anomaly,
          1,
          unit
        )})`}
      </Text>
    </Card>
  );
}

type HistoryTileProps = {
  variable: HistoryVariable;
  result: HistoryVariableResult | undefined;
  rangeLabel: string;
};

// Rain and humidity tiles: the average change over the range, in the colour of its direction.
function HistoryTile({ variable, result, rangeLabel }: HistoryTileProps) {
  const meta = VARIABLE_META[variable];
  if (!result) {
    return <MetricTile label={meta.label} value="…" color={meta.color} />;
  }
  const period = baselineLabel(result);
  const summary = result.summary;
  if (!result.available || !summary) {
    return (
      <MetricTile
        label={meta.label}
        value={UNAVAILABLE_LABEL}
        color={meta.color}
        detail={historyUnavailableMessage(result)}
      />
    );
  }
  return (
    <MetricTile
      label={meta.label}
      value={formatAnomaly(
        summary.meanAnomaly,
        meta.anomalyDecimals,
        result.unit
      )}
      valueColor={anomalyColor(variable, summary.meanAnomaly)}
      color={meta.color}
      caption={rangeLabel}
      detail={`vs ${period}`}
    />
  );
}
