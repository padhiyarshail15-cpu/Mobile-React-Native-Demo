import { View } from 'react-native';

import {
  BookOpen,
  ChartLine,
  GitCompareArrows,
  MapPin,
  MessageCircle,
} from 'lucide-react-native';

import { Chip, Text } from '@repo/ui';

import { useStyles } from './QuickActions.styles';

type QuickActionsProps = {
  onAskAi: () => void;
};

// Only Ask AI is wired now. The rest arrive in later weeks.
export function QuickActions({ onAskAi }: QuickActionsProps) {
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
          disabled
          accessibilityHint="Coming in Week 3"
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
          disabled
          accessibilityHint="Coming in Week 5"
        />
        <Chip label="Ask AI" icon={MessageCircle} onPress={onAskAi} />
      </View>
    </View>
  );
}
