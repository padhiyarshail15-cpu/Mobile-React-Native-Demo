import { View } from 'react-native';

import { Text } from '@repo/ui';

import { useStyles } from './home-hero.styles';

// The headline at the top of the Home page.
export function HomeHero() {
  const styles = useStyles();
  return (
    <View style={styles.container}>
      <Text style={styles.headline}>Understand your local climate</Text>
      <Text style={styles.subtitle}>
        Explore climate data, trends and insights with AI.
      </Text>
    </View>
  );
}
