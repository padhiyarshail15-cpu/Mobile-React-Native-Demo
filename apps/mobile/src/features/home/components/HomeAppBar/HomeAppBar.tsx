import { View } from 'react-native';

import { Leaf } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, Text, colors, spacing } from '@repo/ui';

import { useStyles } from './home-app-bar.styles';

// The brand row at the top of Home. It stays put while the page scrolls below it.
export function HomeAppBar() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.bar,
        {
          paddingTop: insets.top + spacing.sm,
          paddingLeft: insets.left + spacing.lg,
          paddingRight: insets.right + spacing.lg,
        },
      ]}>
      <View style={styles.logo}>
        <Icon icon={Leaf} size={26} color={colors.onDark} />
      </View>
      <Text style={styles.brandName} accessibilityRole="header">
        ClimateLens AI
      </Text>
    </View>
  );
}
