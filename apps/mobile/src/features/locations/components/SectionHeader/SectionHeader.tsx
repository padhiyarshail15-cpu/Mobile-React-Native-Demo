import { Pressable, View } from 'react-native';

import { Icon, Text, colors } from '@repo/ui';
import type { IconGlyph } from '@repo/ui';

import { useStyles } from './section-header.styles';

type SectionHeaderProps = {
  title: string;
  icon?: IconGlyph;
  actions?: { label: string; onPress: () => void }[];
};

// A section's title, with text buttons at the end of the line.
export function SectionHeader({
  title,
  icon,
  actions = [],
}: SectionHeaderProps) {
  const styles = useStyles();
  return (
    <View style={styles.container}>
      {icon ? <Icon icon={icon} color={colors.primary} /> : null}
      <Text variant="heading" accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {actions.map(({ label, onPress }) => (
        <Pressable
          key={label}
          accessibilityRole="button"
          accessibilityLabel={label}
          hitSlop={{ top: 14, bottom: 14, left: 4, right: 4 }}
          onPress={onPress}
          style={styles.actionButton}>
          <Text variant="caption" style={styles.action}>
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
