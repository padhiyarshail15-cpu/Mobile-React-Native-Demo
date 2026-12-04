import { View } from 'react-native';

import { Leaf } from 'lucide-react-native';

import { Icon, Text, colors } from '@repo/ui';

import { useStyles } from './HomeHero.styles';

// Brand row and headline at the top of Home.
export function HomeHero() {
  const styles = useStyles();
  return (
    <View style={styles.container}>
      <View style={styles.brand}>
        <View style={styles.logo}>
          <Icon icon={Leaf} size={26} color={colors.onDark} />
        </View>
        <Text style={styles.brandName} accessibilityRole="header">
          ClimateLens AI
        </Text>
      </View>
      <Text style={styles.headline}>Understand your local climate</Text>
      <Text style={styles.subtitle}>
        Explore climate data, trends and insights with AI.
      </Text>
    </View>
  );
}
