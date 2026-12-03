import { View } from 'react-native';

import {
  BookOpen,
  ChartLine,
  GitCompareArrows,
  Map as MapIcon,
  MapPin,
  MessageCircle,
} from 'lucide-react-native';

import { Chip, Text } from '@repo/ui';

import { useStyles } from './QuickActions.styles';

type QuickActionsProps = {
  onAskAi: () => void;
  onOpenDetails: () => void;
  onOpenHistory: () => void;
  onCompare: () => void;
  // Left out while the Climate Map is switched off (see config/features.ts): no handler, no chip.
  onOpenMap?: () => void;
};

// Ask AI, Location details, History and Compare are wired. Learn arrives in Week 7.
export function QuickActions({
  onAskAi,
  onOpenDetails,
  onOpenHistory,
  onCompare,
  onOpenMap,
}: QuickActionsProps) {
  const styles = useStyles();
  return (
    <View style={styles.container}>
      <Text variant="heading">Quick actions</Text>
      <View style={styles.row}>
        <Chip
          label="Learn"
          icon={BookOpen}
          disabled
          accessibilityHint="Coming in Week 7"
        />
        <Chip
          label="Location details"
          icon={MapPin}
          onPress={onOpenDetails}
          accessibilityHint="Opens the climate details for this location"
        />
        <Chip
          label="History"
          icon={ChartLine}
          onPress={onOpenHistory}
          accessibilityHint="Opens the yearly and monthly history of this location"
        />
        <Chip
          label="Compare"
          icon={GitCompareArrows}
          onPress={onCompare}
          accessibilityHint="Compares this location with another one"
        />
        {onOpenMap ? (
          <Chip
            label="Map"
            icon={MapIcon}
            onPress={onOpenMap}
            accessibilityHint="Opens the climate map of every place"
          />
        ) : null}
        <Chip label="Ask AI" icon={MessageCircle} onPress={onAskAi} />
      </View>
    </View>
  );
}
