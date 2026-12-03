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
  onCompare: () => void;
  // Left out while the Climate Map is switched off (see config/features.ts): no handler, no chip.
  onOpenMap?: () => void;
};

// Ask AI, Location details and Compare are wired. The rest arrive in later weeks.
export function QuickActions({
  onAskAi,
  onOpenDetails,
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
          disabled
          accessibilityHint="Coming in Week 4"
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
