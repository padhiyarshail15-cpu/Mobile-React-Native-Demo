import { useState } from 'react';

import { View } from 'react-native';

import { Button, Card, Text } from '@repo/ui';

import { MONTHS_SHOWN, baselineLine, trailingMonths } from '../chartData';
import { chartHeading, gapNote, sourceLine } from '../chartNotes';
import {
  formatAnomaly,
  formatMetric,
  formatMonthNumber,
  formatYearMonth,
} from '../format';
import { DEFAULT_PERIOD, isMonthly, resolvePeriod } from '../periodRange';
import type { PeriodRange, PeriodSelection } from '../periodRange';
import { VARIABLE_META, unavailableMessage } from '../present';
import { useTimeseriesQuery } from '../queries';
import { takeawayLines } from '../takeaway';
import { CLIMATE_VARIABLES } from '../types';
import type {
  ClimateIndicators,
  ClimateVariable,
  VariableIndicator,
} from '../types';

import { DetailRow } from './DetailRow';
import { useStyles } from './DetailsTabs.styles';
import { PeriodControls } from './PeriodControls';
import { TimeseriesChart } from './TimeseriesChart';

type HistoryTabProps = {
  data: ClimateIndicators;
  onOpenMetricDetails: () => void;
};

export function HistoryTab({ data, onOpenMetricDetails }: HistoryTabProps) {
  const styles = useStyles();
  const [selection, setSelection] = useState<PeriodSelection>(DEFAULT_PERIOD);
  // Partial years end at the current year, so they show as gaps.
  const result = resolvePeriod(selection, new Date().getUTCFullYear());
  const range = result.ok ? result.range : null;

  return (
    <View style={styles.section}>
      <Text variant="caption" muted>
        {isMonthly(selection)
          ? `Monthly values for the latest 12 months, against the ${data.baseline.period} average for each month.`
          : `Each year is compared with the ${data.baseline.period} baseline.`}
      </Text>
      <Button
        title="Metric details"
        variant="outline"
        size="sm"
        onPress={onOpenMetricDetails}
        accessibilityHint="Opens the yearly average, lowest and highest year, and data source for each variable"
      />
      <PeriodControls
        selection={selection}
        onChange={setSelection}
        message={result.ok ? null : result.message}
      />
      {CLIMATE_VARIABLES.map(name => (
        <VariableHistory
          key={name}
          locationId={data.location.id}
          variable={data.variables[name]}
          baseline={data.baseline.period}
          range={range}
        />
      ))}
    </View>
  );
}

type VariableHistoryProps = {
  locationId: number;
  variable: VariableIndicator;
  baseline: string;
  range: PeriodRange | null;
};

function VariableHistory({
  locationId,
  variable,
  baseline,
  range,
}: VariableHistoryProps) {
  const styles = useStyles();
  const { label, decimals, anomalyDecimals } = VARIABLE_META[variable.variable];
  const { unit, lastCompleteYear: year, trend } = variable;

  if (!variable.available) {
    return (
      <Card style={styles.card}>
        <Text variant="heading">{label}</Text>
        <Text variant="caption" muted>
          {unavailableMessage(variable)}
        </Text>
      </Card>
    );
  }

  // Trends are small numbers (−0.13 °C), so they get one more digit than an anomaly.
  const trendDigits = anomalyDecimals + 1;

  return (
    <Card style={styles.card}>
      <Text variant="heading">{label}</Text>
      {year ? (
        <>
          <DetailRow
            label={`Year ${year.year}`}
            value={`${formatMetric(
              year.value,
              decimals,
              unit
            )} (${formatAnomaly(
              year.anomaly,
              anomalyDecimals,
              unit
            )} vs ${baseline})`}
          />
          <DetailRow
            label="Highest month"
            value={`${formatMonthNumber(year.highest.month)} · ${formatMetric(
              year.highest.value,
              decimals,
              unit
            )}`}
          />
          <DetailRow
            label="Lowest month"
            value={`${formatMonthNumber(year.lowest.month)} · ${formatMetric(
              year.lowest.value,
              decimals,
              unit
            )}`}
          />
        </>
      ) : (
        <Text variant="caption" muted>
          No complete year yet.
        </Text>
      )}
      {trend ? (
        <>
          <DetailRow
            label="Trend"
            value={`${formatAnomaly(
              trend.perDecade,
              trendDigits,
              unit
            )} per decade (${trend.fromYear}–${trend.toYear})`}
          />
          <Text variant="caption" muted>
            {`${trend.years} years. ${trend.method}.`}
          </Text>
        </>
      ) : (
        <Text variant="caption" muted>
          Not enough years for a trend.
        </Text>
      )}
      <VariableChart
        locationId={locationId}
        variable={variable.variable}
        color={VARIABLE_META[variable.variable].color}
        range={range}
      />
    </Card>
  );
}

type VariableChartProps = {
  locationId: number;
  variable: ClimateVariable;
  color: string;
  range: PeriodRange | null;
};

function VariableChart({
  locationId,
  variable,
  color,
  range,
}: VariableChartProps) {
  if (!range) {
    return null;
  }
  return (
    <RangeChart
      locationId={locationId}
      variable={variable}
      color={color}
      range={range}
    />
  );
}

function RangeChart({
  locationId,
  variable,
  color,
  range,
}: {
  locationId: number;
  variable: ClimateVariable;
  color: string;
  range: PeriodRange;
}) {
  const query = useTimeseriesQuery({
    locationId,
    variable,
    granularity: range.granularity,
    from: range.from,
    to: range.to,
  });

  if (query.isError) {
    return (
      <Text variant="caption" muted>
        The chart could not be loaded.
      </Text>
    );
  }
  if (!query.data) {
    return (
      <Text variant="caption" muted>
        Loading chart…
      </Text>
    );
  }

  const { granularity, baseline } = query.data;
  // Monthly charts show the latest 12 months that have data, whatever years were fetched.
  const points =
    granularity === 'month'
      ? trailingMonths(query.data.points, MONTHS_SHOWN)
      : query.data.points;
  // Yearly: one flat line. Monthly: each month against the same calendar month of the baseline.
  const baselineLineValue = baselineLine(points, granularity, baseline);
  const { decimals, anomalyDecimals } = VARIABLE_META[variable];
  const takeaways = takeawayLines({
    points,
    granularity,
    unit: query.data.unit,
    decimals,
    anomalyDecimals,
    baseline,
  });

  const gap = gapNote(points, granularity);
  const source = sourceLine(query.data.provenance, granularity);

  return (
    <>
      <Text variant="caption">
        {chartHeading(variable, granularity, query.data.unit)}
      </Text>
      <TimeseriesChart
        points={points}
        color={color}
        granularity={granularity}
        baseline={baselineLineValue}
        fromZero={VARIABLE_META[variable].chartFromZero}
      />
      {granularity === 'month' && points.length > 0 ? (
        <Text variant="caption" muted>
          {`Showing ${formatYearMonth(points[0].period)} – ${formatYearMonth(
            points[points.length - 1].period
          )}, ending at the latest month with data.`}
        </Text>
      ) : null}
      {baselineLineValue !== null && baseline ? (
        <Text variant="caption" muted>
          {granularity === 'month'
            ? `Dashed line: ${baseline.period} average for each month.`
            : `Dashed line: ${baseline.period} average.`}
        </Text>
      ) : null}
      {gap ? (
        <Text variant="caption" muted>
          {gap}
        </Text>
      ) : null}
      {takeaways.map(line => (
        <Text key={line} variant="caption" muted>
          {line}
        </Text>
      ))}
      {source ? (
        <Text variant="caption" muted>
          {source}
        </Text>
      ) : null}
    </>
  );
}
