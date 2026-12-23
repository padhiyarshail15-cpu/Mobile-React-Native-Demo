import { Animated, Image, Pressable, View } from 'react-native';

import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Info,
  MapPin,
  Minus,
} from 'lucide-react-native';

import { Button, Icon, Text, colors, spacing } from '@repo/ui';
import { GradientWash } from '~/components/GradientWash/GradientWash';
import type { WarmingBand, WarmingDisplay } from '~/features/warming/present';
import { useEntrance } from '~/hooks/useEntrance';

import { GradientNumber } from '../GradientNumber';
import { homeHeroImage } from '../HomeBackground';
import { WarmingArrow } from '../WarmingArrow';

import { useProgressFraction } from './useProgressFraction';
import { usePulse } from './usePulse';
import { useStyles } from './warming-card.styles';

export type WarmingCardState =
  | { kind: 'no-location' }
  | { kind: 'loading' }
  | { kind: 'error'; message: string; onRetry: () => void }
  | { kind: 'unavailable'; message: string }
  | {
      kind: 'ready';
      display: WarmingDisplay;
      onInfo: () => void;
      // Missing when the assistant is switched off.
      onAsk?: () => void;
    };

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

const ENTRANCE_MS = 1200;
// The part of the entrance in which the recent temperature counts up from the earlier one.
const COUNT_START = 0.3;
const COUNT_END = 0.8;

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

      <CardBody
        place={place}
        state={state}
        onChangeLocation={onChangeLocation}
      />

      {state.kind === 'ready' && state.onAsk ? (
        <Pressable
          style={styles.ask}
          onPress={state.onAsk}
          accessibilityRole="button"
          accessibilityHint="Opens Ask AI with a question about this number">
          <Text style={styles.askText}>Ask what this means for me</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function CardBody({
  place,
  state,
  onChangeLocation,
}: {
  place: string | null;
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
      return <Placeholder />;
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
    case 'ready': {
      // The entrance plays again for another place or period, not for a refresh of the same one.
      const motionKey = `${place}|${state.display.recentLabel}`;
      return (
        <Values key={motionKey} motionKey={motionKey} display={state.display} />
      );
    }
  }
}

// Blocks the size of the numbers, so the card does not jump when they arrive.
function Placeholder() {
  const styles = useStyles();
  const opacity = usePulse();

  return (
    <Animated.View
      testID="warming-loading"
      accessible
      accessibilityLabel="Loading long-term records"
      style={[styles.placeholder, { opacity }]}>
      <View style={styles.placeholderValues}>
        <View style={styles.placeholderSmall} />
        <View style={styles.placeholderLarge} />
      </View>
      <View style={styles.divider} />
      <View style={styles.placeholderBadge} />
    </Animated.View>
  );
}

// From 0 to 1 while the entrance is between start and end.
function slice(progress: Animated.Value, start: number, end: number) {
  return progress.interpolate({
    inputRange: [start, end],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
}

type RecentValueProps = {
  from: string;
  to: string;
  color: string;
  progress: Animated.Value;
};

function RecentValue({ from, to, color, progress }: RecentValueProps) {
  const fraction = useProgressFraction(progress, COUNT_START, COUNT_END);
  // The earlier temperature is shown as "≈26.8".
  const start = Number(from.replace('≈', ''));
  const shown = start + (Number(to) - start) * fraction;

  return (
    <GradientNumber
      value={to}
      shownValue={shown.toFixed(1)}
      unit="°C"
      fontSize={48}
      from={colors.warmingGlow}
      to={color}
    />
  );
}

type ValuesProps = {
  display: WarmingDisplay;
  motionKey: string;
};

function Values({ display, motionKey }: ValuesProps) {
  const styles = useStyles();
  const progress = useEntrance(motionKey, {
    duration: ENTRANCE_MS,
    useNativeDriver: false,
  });
  const badgeIn = slice(progress, 0.75, 1);
  const bandColor = BAND_COLORS[display.band];
  const DirectionIcon = DIRECTION_ICONS[display.direction];

  return (
    <>
      {display.recentValue !== null && display.baselineValue !== null ? (
        <View
          style={styles.values}
          accessible
          accessibilityLabel={display.accessibilityLabel}>
          <Animated.View
            style={[styles.baseline, { opacity: slice(progress, 0, 0.25) }]}>
            <Text style={styles.baselineValue}>
              {display.baselineValue}
              <Text style={styles.baselineUnit}>°C</Text>
            </Text>
            <Text style={styles.period}>{display.baselineLabel}</Text>
          </Animated.View>
          <Animated.View
            style={{
              opacity: slice(progress, 0.15, 0.45),
              transform: [
                {
                  translateX: slice(progress, 0.15, 0.45).interpolate({
                    inputRange: [0, 1],
                    outputRange: [-spacing.md, 0],
                  }),
                },
              ],
            }}>
            <WarmingArrow
              color={bandColor}
              glow={
                display.direction === 'down'
                  ? colors.warmingCooling
                  : colors.warmingGlow
              }
              direction={display.direction}
            />
          </Animated.View>
          <Animated.View
            style={[
              styles.recent,
              { opacity: slice(progress, COUNT_START, COUNT_START + 0.1) },
            ]}>
            <RecentValue
              from={display.baselineValue}
              to={display.recentValue}
              color={bandColor}
              progress={progress}
            />
            <Text style={styles.period}>{display.recentLabel}</Text>
          </Animated.View>
        </View>
      ) : (
        <Text
          style={styles.periodsOnly}
          accessibilityLabel={display.accessibilityLabel}>
          {display.recentLabel} compared with {display.baselineLabel}
        </Text>
      )}

      <View style={styles.divider} />

      <Animated.View
        style={[
          styles.badge,
          {
            opacity: badgeIn,
            transform: [
              {
                translateY: badgeIn.interpolate({
                  inputRange: [0, 1],
                  outputRange: [spacing.md, 0],
                }),
              },
            ],
          },
        ]}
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
      </Animated.View>
    </>
  );
}
