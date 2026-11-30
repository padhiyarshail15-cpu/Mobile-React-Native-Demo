import { Linking } from 'react-native';

import { Card, Chip, Text } from '@repo/ui';

import { formatDate, formatYearMonth } from '../format';
import { dataTypeLabel } from '../present';
import type { Provenance } from '../types';

import { DetailRow } from './DetailRow';
import { useStyles } from './SourceBadge.styles';

type SourceBadgeProps = {
  provenance: Provenance;
  title: string;
};

// Everything a reader needs to judge one number: who made it, what it measures, which years,
// how coarse it is, when we got it, and what it cannot tell you.
export function SourceBadge({ provenance, title }: SourceBadgeProps) {
  const styles = useStyles();
  const retrieved = provenance.providerVersion
    ? `${formatDate(provenance.retrievedAt)} · API ${
        provenance.providerVersion
      }`
    : formatDate(provenance.retrievedAt);

  return (
    <Card style={styles.card} accessibilityLabel={`Source for ${title}`}>
      <Text variant="heading">{title}</Text>
      <DetailRow
        label="Source"
        value={`${provenance.sourceName} · ${dataTypeLabel(
          provenance.dataType
        )}`}
      />
      <DetailRow
        label="Variable"
        value={`${provenance.variable} (${provenance.sourceUnit})`}
      />
      <DetailRow
        label="Period"
        value={`${formatYearMonth(provenance.periodStart)} – ${formatYearMonth(
          provenance.periodEnd
        )}`}
      />
      <DetailRow label="Baseline" value={provenance.baseline} />
      <DetailRow label="Resolution" value={provenance.spatialResolution} />
      <DetailRow label="Retrieved" value={retrieved} />
      <Text variant="caption" muted>
        Limitations
      </Text>
      {provenance.limitations.map(limitation => (
        <Text key={limitation} variant="caption" muted>
          {`• ${limitation}`}
        </Text>
      ))}
      <Text variant="caption" muted>
        {provenance.attribution}
      </Text>
      <Chip
        label="Open source documentation"
        onPress={() => {
          Linking.openURL(provenance.sourceUrl);
        }}
        accessibilityHint="Opens the data source documentation in the browser"
      />
    </Card>
  );
}
