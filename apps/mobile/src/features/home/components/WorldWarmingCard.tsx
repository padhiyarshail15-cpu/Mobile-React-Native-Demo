import { ActivityIndicator, Pressable, View } from 'react-native';

import { Globe, Info } from 'lucide-react-native';

import { Button, Icon, Text, colors } from '@repo/ui';
import type { GlobalWarmingDisplay } from '~/features/globalWarming/present';
import type { GlobalYearValue } from '~/features/globalWarming/types';

import { GlobalWarmingChart } from './GlobalWarmingChart';
import { BAND_COLORS } from './WarmingCard/WarmingCard';
import { useStyles } from './WorldWarmingCard.styles';

export type WorldWarmingCardState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string; onRetry: () => void }
  | { kind: 'unavailable'; message: string }
  | {
      kind: 'ready';
      display: GlobalWarmingDisplay;
      series: GlobalYearValue[];
      thresholds: number[];
      onInfo: () => void;
    };

// The whole world against pre-industrial (1850–1900), next to the Paris Agreement limits.
export function WorldWarmingCard({ state }: { state: WorldWarmingCardState }) {
  const styles = useStyles();

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Icon icon={Globe} size={26} color={colors.primary} />
        <Text style={styles.title} accessibilityRole="header">
          The whole world{' '}
          <Text style={styles.titleNote}>vs pre-industrial (1850–1900)</Text>
        </Text>
        {state.kind === 'ready' ? (
          <Pressable
            onPress={state.onInfo}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="About the world numbers"
            accessibilityHint="Shows how the world numbers are made and where they come from">
            <Icon icon={Info} size={20} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      <Body state={state} />
    </View>
  );
}

function Body({ state }: { state: WorldWarmingCardState }) {
  const styles = useStyles();

  switch (state.kind) {
    case 'loading':
      return (
        <View style={styles.message} testID="world-loading">
          <ActivityIndicator color={colors.primary} />
        </View>
      );
    case 'error':
      return (
        <View style={styles.message}>
          <Text muted>{state.message}</Text>
          <Button
            title="Retry"
            variant="outline"
            onPress={state.onRetry}
            accessibilityLabel="Retry the world numbers"
          />
        </View>
      );
    case 'unavailable':
      return (
        <View style={styles.message}>
          <Text muted>{state.message}</Text>
        </View>
      );
    case 'ready': {
      const { display } = state;
      const bandColor = BAND_COLORS[display.band];
      return (
        <>
          <View
            style={styles.values}
            accessible
            accessibilityLabel={display.accessibilityLabel}>
            <View>
              <Text style={[styles.latest, { color: bandColor }]}>
                {display.latest}
              </Text>
              <Text style={styles.caption}>in {display.latestYear}</Text>
            </View>
            <View style={styles.recent}>
              <Text style={styles.recentValue}>{display.recentMean}</Text>
              <Text style={styles.caption}>
                10-year average ({display.recentLabel})
              </Text>
            </View>
          </View>
          <GlobalWarmingChart
            series={state.series}
            thresholds={state.thresholds}
            color={bandColor}
          />
          <Text style={styles.note}>
            {display.thresholdNote ? `${display.thresholdNote} ` : ''}
            Paris Agreement limits refer to long-term averages, not single
            years.
          </Text>
        </>
      );
    }
  }
}
