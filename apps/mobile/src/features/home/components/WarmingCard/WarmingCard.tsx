import { ActivityIndicator, Image, Pressable, View } from 'react-native';

import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Info,
  MapPin,
  Minus,
} from 'lucide-react-native';

import { Button, Icon, Text, colors } from '@repo/ui';
import type { WarmingBand, WarmingDisplay } from '~/features/warming/present';

import { GradientNumber } from './GradientNumber';
import { GradientWash } from './GradientWash';
import { homeHeroImage } from './HomeBackground';
import { WarmingArrow } from './WarmingArrow';
import { useStyles } from './WarmingCard.styles';

export type WarmingCardState =
  | { kind: 'no-location' }
  | { kind: 'loading' }
  | { kind: 'error'; message: string; onRetry: () => void }
  | { kind: 'unavailable'; message: string }
  | { kind: 'ready'; display: WarmingDisplay; onInfo: () => void };

type WarmingCardProps = {
  // "Bengaluru, Karnataka, IN"; null when nothing is chosen.
  place: string | null;
  onChangeLocation: () => void;
  state: WarmingCardState;
};

export const BAND_COLORS: Record<WarmingBand, string> = {
  cooling: colors.warmingCooling,
  slight: colors.warmingSlight,
  moderate: colors.warmingModerate,
  high: colors.warmingHigh,
};

const DIRECTION_ICONS = { up: ArrowUp, down: ArrowDown, flat: Minus };

// The Home headline: how much warmer this place is than in 1951-1980.
export function WarmingCard({
  place,
  onChangeLocation,
  state,
}: WarmingCardProps) {
  const styles = useStyles();

  return (
    <View style={styles.card}>
      <View style={styles.photo} pointerEvents="none">
        <Image
          source={homeHeroImage}
          style={styles.photoImage}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
        <GradientWash
          id="warmingCardPhoto"
          washes={[
            {
              x1: 0,
              y1: 0,
              x2: 1,
              y2: 0,
              stops: [
                { offset: 0, color: colors.hero, opacity: 1 },
                { offset: 0.45, color: colors.hero, opacity: 0.9 },
                { offset: 1, color: colors.hero, opacity: 0.35 },
              ],
            },
          ]}
        />
      </View>

      <View style={styles.topRow}>
        <Pressable
          style={styles.location}
          onPress={onChangeLocation}
          accessibilityRole="button"
          accessibilityLabel={
            place ? `Your location: ${place}` : 'Choose your location'
          }
          accessibilityHint="Opens Explore to choose a location">
          <Icon icon={MapPin} size={22} color={colors.leaf} />
          <Text style={styles.locationText} numberOfLines={2}>
            {place ? `Your Location: ${place}` : 'Choose your location'}
          </Text>
          <Icon icon={ChevronDown} size={18} color={colors.onDark} />
        </Pressable>
        {state.kind === 'ready' ? (
          <Pressable
            onPress={state.onInfo}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="About these numbers"
            accessibilityHint="Shows the data sources and how the numbers are made">
            <Icon icon={Info} size={20} color={colors.onDarkMuted} />
          </Pressable>
        ) : null}
      </View>

      <Text style={styles.title} accessibilityRole="header">
        Temperature Increase in Your Location{' '}
        <Text style={styles.titleNote}>(since 1951–1980)</Text>
      </Text>

      <CardBody state={state} onChangeLocation={onChangeLocation} />
    </View>
  );
}

function CardBody({
  state,
  onChangeLocation,
}: {
  state: WarmingCardState;
  onChangeLocation: () => void;
}) {
  const styles = useStyles();

  switch (state.kind) {
    case 'no-location':
      return (
        <View style={styles.message}>
          <Text style={styles.messageText}>
            Pick a place to see how much warmer it is than in 1951–1980.
          </Text>
          <Button
            title="Choose a location"
            onPress={onChangeLocation}
            style={styles.messageButton}
          />
        </View>
      );
    case 'loading':
      return (
        <View style={styles.message} testID="warming-loading">
          <ActivityIndicator color={colors.onDark} />
          <Text style={styles.messageText}>Loading long-term records…</Text>
        </View>
      );
    case 'error':
      return (
        <View style={styles.message}>
          <Text style={styles.messageText}>{state.message}</Text>
          <Button
            title="Retry"
            variant="outline"
            onPress={state.onRetry}
            style={[styles.messageButton, styles.retry]}
            textStyle={styles.retryLabel}
          />
        </View>
      );
    case 'unavailable':
      return (
        <View style={styles.message}>
          <Text style={styles.messageText}>{state.message}</Text>
        </View>
      );
    case 'ready':
      return <Values display={state.display} />;
  }
}

function Values({ display }: { display: WarmingDisplay }) {
  const styles = useStyles();
  const bandColor = BAND_COLORS[display.band];
  const DirectionIcon = DIRECTION_ICONS[display.direction];

  return (
    <>
      {display.recentValue !== null && display.baselineValue !== null ? (
        <View
          style={styles.values}
          accessible
          accessibilityLabel={display.accessibilityLabel}>
          <View style={styles.baseline}>
            <Text style={styles.baselineValue}>
              {display.baselineValue}
              <Text style={styles.baselineUnit}>°C</Text>
            </Text>
            <Text style={styles.period}>{display.baselineLabel}</Text>
          </View>
          <WarmingArrow
            color={bandColor}
            glow={
              display.direction === 'down'
                ? colors.warmingCooling
                : colors.warmingGlow
            }
            direction={display.direction}
          />
          <View style={styles.recent}>
            <GradientNumber
              value={display.recentValue}
              unit="°C"
              fontSize={48}
              from={colors.warmingGlow}
              to={bandColor}
            />
            <Text style={styles.period}>{display.recentLabel}</Text>
          </View>
        </View>
      ) : (
        <Text
          style={styles.periodsOnly}
          accessibilityLabel={display.accessibilityLabel}>
          {display.recentLabel} compared with {display.baselineLabel}
        </Text>
      )}

      <View style={styles.divider} />

      <View
        style={styles.badge}
        accessible
        accessibilityLabel={`${display.change}. ${display.caption}`}>
        <Icon icon={DirectionIcon} size={26} color={bandColor} />
        <Text style={[styles.badgeValue, { color: bandColor }]}>
          {display.change.replace(' ', '')}
        </Text>
        <Text
          style={styles.badgeCaption}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}>
          {display.caption}
        </Text>
      </View>
    </>
  );
}
