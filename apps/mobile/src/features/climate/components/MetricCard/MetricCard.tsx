import { useState } from 'react';

import { Pressable, View } from 'react-native';

import { ChevronDown, ChevronUp } from 'lucide-react-native';

import { Card, Icon, Text } from '@repo/ui';

import { formatAnomaly } from '../../format';
import type { HistoryRange } from '../../historyPeriod';
import {
  anomalyColor,
  baselineLabel,
  historyUnavailableMessage,
} from '../../historyPresent';
import { UNIT_NOTES, metricInsight } from '../../metricDetails';
import type { AmountRow } from '../../metricDetails';
import { VARIABLE_META, dataTypeLabel } from '../../present';
import type { HistoryVariableResult } from '../../types';
import { DetailRow } from '../DetailRow';
import { HistoryFigures } from '../HistoryFigures/HistoryFigures';

import { useStyles } from './metric-card.styles';

type MetricCardProps = {
  result: HistoryVariableResult;
  range: HistoryRange;
  // The average amounts in the baseline and in the chosen years.
  amounts: AmountRow[];
  initiallyExpanded?: boolean;
};

// One variable. Closed, it shows the change and what it is compared with. Opened, it explains the
// change in a sentence and adds the figures, the chart, the real amounts and the source.
export function MetricCard({
  result,
  range,
  amounts,
  initiallyExpanded = false,
}: MetricCardProps) {
  const styles = useStyles();
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const { label, color, anomalyDecimals } = VARIABLE_META[result.variable];
  const { summary, provenance, unit } = result;

  if (!result.available || !summary) {
    return (
      <Card style={styles.card}>
        <View style={styles.header}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text variant="heading" style={styles.title}>
            {label}
          </Text>
        </View>
        <Text variant="caption" muted>
          {result.available
            ? 'No complete years in this range yet.'
            : historyUnavailableMessage(result)}
        </Text>
      </Card>
    );
  }

  const change = formatAnomaly(summary.meanAnomaly, anomalyDecimals, unit);
  const against = `vs ${baselineLabel(result)}`;

  return (
    <Card style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${change} ${against}`}
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(open => !open)}
        style={styles.header}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <View style={styles.title}>
          <Text variant="heading">{label}</Text>
          <Text variant="caption" muted>
            {against}
          </Text>
        </View>
        <Text
          variant="title"
          style={{ color: anomalyColor(result.variable, summary.meanAnomaly) }}>
          {change}
        </Text>
        <Icon icon={expanded ? ChevronUp : ChevronDown} />
      </Pressable>
      {expanded ? (
        <View style={styles.body}>
          <Text variant="body">{metricInsight(result)}</Text>
          <View style={styles.divider} />
          <HistoryFigures result={result} summary={summary} range={range} />
          {amounts.length > 0 ? (
            <View style={styles.amounts}>
              {amounts.map(row => (
                <DetailRow key={row.label} {...row} />
              ))}
            </View>
          ) : null}
          <Text variant="caption" muted>
            {UNIT_NOTES[result.variable]}
          </Text>
          {provenance ? (
            <View style={styles.source}>
              <Text variant="caption" muted>
                {`Source: ${provenance.sourceName} · ${dataTypeLabel(
                  provenance.dataType
                )} · ${provenance.spatialResolution}`}
              </Text>
              {provenance.limitations.length > 0 ? (
                <Text variant="caption" muted>
                  Limitations
                </Text>
              ) : null}
              {provenance.limitations.map(limitation => (
                <Text key={limitation} variant="caption" muted>
                  {`• ${limitation}`}
                </Text>
              ))}
              <Text variant="caption" muted>
                {provenance.attribution}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}
