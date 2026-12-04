import { Pressable, View } from 'react-native';

import {
  ArrowLeftRight,
  MapPin,
  Sparkle,
  TrendingUp,
} from 'lucide-react-native';

import { Icon, Text, colors } from '@repo/ui';
import type { IconGlyph } from '@repo/ui';

import { useStyles } from './ActionGrid.styles';

type ActionGridProps = {
  // Without a chosen place, the place actions are switched off.
  hasLocation: boolean;
  onOpenDetails: () => void;
  onOpenHistory: () => void;
  onCompare: () => void;
  onAskAi: () => void;
};

type Action = {
  title: string;
  subtitle: string;
  icon: IconGlyph;
  color: string;
  onPress: () => void;
  needsLocation: boolean;
  hint: string;
};

// The four shortcuts under the warming card, two per row.
export function ActionGrid({
  hasLocation,
  onOpenDetails,
  onOpenHistory,
  onCompare,
  onAskAi,
}: ActionGridProps) {
  const styles = useStyles();
  const actions: Action[] = [
    {
      title: 'Location Details',
      subtitle: 'Climate metrics & trends',
      icon: MapPin,
      color: colors.leaf,
      onPress: onOpenDetails,
      needsLocation: true,
      hint: 'Opens the climate details for this location',
    },
    {
      title: 'Historical Climate',
      subtitle: 'Past data & analysis',
      icon: TrendingUp,
      color: colors.leaf,
      onPress: onOpenHistory,
      needsLocation: true,
      hint: 'Opens the yearly and monthly history of this location',
    },
    {
      title: 'Compare Locations',
      subtitle: 'Side-by-side trends',
      icon: ArrowLeftRight,
      color: colors.leaf,
      onPress: onCompare,
      needsLocation: true,
      hint: 'Compares this location with another one',
    },
    {
      title: 'Ask Climate AI',
      subtitle: 'Get climate insights',
      icon: Sparkle,
      color: colors.secondary,
      onPress: onAskAi,
      needsLocation: false,
      hint: 'Opens Ask AI',
    },
  ];

  return (
    <View style={styles.grid}>
      {actions.map(action => {
        const disabled = action.needsLocation && !hasLocation;
        return (
          <Pressable
            key={action.title}
            style={({ pressed }) => [
              styles.card,
              pressed && styles.pressed,
              disabled && styles.disabled,
            ]}
            onPress={action.onPress}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={action.title}
            accessibilityHint={
              disabled ? 'Choose a location first' : action.hint
            }
            accessibilityState={{ disabled }}>
            <Icon icon={action.icon} size={34} color={action.color} />
            <View style={styles.texts}>
              <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
                {action.title}
              </Text>
              <Text
                style={styles.subtitle}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}>
                {action.subtitle}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
