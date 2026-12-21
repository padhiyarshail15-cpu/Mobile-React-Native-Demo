import { View } from 'react-native';

import { Card, Text } from '@repo/ui';
import type { LineSeries } from '~/components/AnomalyLineChart/anomaly-line-chart.utils';
import { AnomalyLineChart } from '~/components/AnomalyLineChart/AnomalyLineChart';
import { MAX_BAR_YEARS } from '~/features/climate/barScale';
import { RainCredit } from '~/features/climate/components/RainCredit/RainCredit';
import { baselineLabel } from '~/features/climate/historyPresent';
import { yearsLabel } from '~/features/climate/metricDetails';
import type { AmountRow } from '~/features/climate/metricDetails';
import { VARIABLE_META, dataTypeLabel } from '~/features/climate/present';

import {
  missingMessage,
  readingNotes,
  takeawayParts,
  withSummary,
} from '../../compareHistory';
import type { ComparedPlace } from '../../compareHistory';
import { PLACE_COLORS } from '../../present';
import { CompareBarChart } from '../CompareBarChart/CompareBarChart';

import { useStyles } from './comparison-result.styles';
import { PlaceSummaryCard } from './PlaceSummaryCard';

type ComparisonResultProps = {
  first: ComparedPlace;
  second: ComparedPlace;
  // Each place's average amounts, in the same order.
  amounts: [AmountRow[], AmountRow[]];
};

// The answer first, then the chart, a card per place, and anything that changes how to read it.
export function ComparisonResult({
  first,
  second,
  amounts,
}: ComparisonResultProps) {
  const styles = useStyles();
  const a = withSummary(first);
  const b = withSummary(second);

  if (!a || !b) {
    const missing = [...(a ? [] : [first]), ...(b ? [] : [second])];
    return (
      <Card style={styles.card} accessibilityRole="alert">
        <Text variant="heading">Nothing to compare here</Text>
        {missing.map(place => (
          <Text key={place.location.id} variant="body" muted>
            {missingMessage(place)}
          </Text>
        ))}
        <Text variant="caption" muted>
          Try a different place, variable or period.
        </Text>
      </Card>
    );
  }

  const { result } = a;
  const { label, anomalyDecimals } = VARIABLE_META[result.variable];
  const baseline = baselineLabel(result);
  const years = yearsLabel(result);
  const notes = readingNotes(a, b);
  const { provenance } = result;
  const series: [LineSeries, LineSeries] = [
    {
      name: a.location.name,
      color: PLACE_COLORS.first,
      points: a.result.points,
    },
    {
      name: b.location.name,
      color: PLACE_COLORS.second,
      points: b.result.points,
    },
  ];
  const motionKey = `${result.variable}:${years}:${a.location.id}-${b.location.id}`;
  const chartLabel = `${a.location.name} and ${b.location.name}, ${years}, compared with ${baseline}.`;

  return (
    <View style={styles.section}>
      <Card style={styles.card}>
        <Text variant="heading">Key takeaway</Text>
        <Text variant="body">
          {takeawayParts(a, b).map((part, index) =>
            part.color ? (
              <Text
                key={index}
                variant="body"
                style={[styles.highlight, { color: part.color }]}>
                {part.text}
              </Text>
            ) : (
              part.text
            )
          )}
        </Text>
      </Card>

      <Card style={styles.card}>
        <Text variant="heading">{label}</Text>
        <Text variant="caption" muted>
          {`${years} compared with ${baseline}, in ${result.unit}`}
        </Text>
        {result.points.length > MAX_BAR_YEARS ? (
          <AnomalyLineChart
            series={series}
            unit={result.unit}
            digits={anomalyDecimals}
            baseline={baseline}
            motionKey={motionKey}
            accessibilityLabel={`Lines for ${chartLabel}`}
          />
        ) : (
          <CompareBarChart
            series={series}
            digits={anomalyDecimals}
            motionKey={motionKey}
            note={`Line = each place's own ${baseline} average. Darker bars = each place's highest and lowest year.`}
            accessibilityLabel={`Bars for ${chartLabel}`}
          />
        )}
      </Card>

      <View style={styles.cards}>
        <PlaceSummaryCard
          place={a}
          amounts={amounts[0]}
          color={PLACE_COLORS.first}
        />
        <PlaceSummaryCard
          place={b}
          amounts={amounts[1]}
          color={PLACE_COLORS.second}
        />
      </View>

      {notes.length > 0 ? (
        <Card style={styles.card}>
          <Text variant="heading">Good to know</Text>
          {notes.map(note => (
            <Text key={note} variant="caption" muted>
              {`• ${note}`}
            </Text>
          ))}
        </Card>
      ) : null}

      <View>
        {provenance ? (
          <Text variant="caption" muted>
            {`Source: ${provenance.sourceName} · ${dataTypeLabel(
              provenance.dataType
            )}`}
          </Text>
        ) : null}
        {result.variable === 'precipitation' ? <RainCredit /> : null}
      </View>
    </View>
  );
}
