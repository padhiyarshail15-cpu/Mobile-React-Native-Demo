import { Card, Text } from '@repo/ui';

import { insightParts } from '../../insight';
import type { ClimateHistory } from '../../types';
import { useStyles as useDetailsStyles } from '../DetailsTabs.styles';

import { useStyles } from './climate-insight.styles';

type ClimateInsightProps = {
  history: ClimateHistory | undefined;
  loading: boolean;
};

export function ClimateInsight({ history, loading }: ClimateInsightProps) {
  const styles = useStyles();
  const cardStyles = useDetailsStyles();
  const parts = history ? insightParts(history) : [];

  return (
    <Card style={cardStyles.card}>
      <Text variant="heading">Climate Insight</Text>
      <Text variant="body" muted>
        {parts.length === 0
          ? loading
            ? '…'
            : 'Unavailable'
          : parts.map((part, index) =>
              part.color ? (
                <Text
                  key={index}
                  variant="body"
                  style={[styles.value, { color: part.color }]}>
                  {part.text}
                </Text>
              ) : (
                part.text
              )
            )}
      </Text>
    </Card>
  );
}
