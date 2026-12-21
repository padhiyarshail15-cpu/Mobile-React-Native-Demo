import { Image, StyleSheet, View } from 'react-native';

import { colors } from '@repo/ui';
import { GradientWash } from '~/components/GradientWash/GradientWash';

import hero from '../../../../assets/images/home-hero.jpg';

// The photo behind the whole Home screen: dark green at the top (white text sits there), a warm
// sunset glow, and a light fade at the bottom where the white action cards are.
export function HomeBackground() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Image
        source={hero}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
      <GradientWash
        id="homeBackground"
        washes={[
          {
            x1: 1,
            y1: 0,
            x2: 0.2,
            y2: 0.5,
            stops: [
              { offset: 0, color: '#FB923C', opacity: 0.55 },
              { offset: 1, color: '#FB923C', opacity: 0 },
            ],
          },
          {
            x1: 0,
            y1: 0,
            x2: 0,
            y2: 1,
            stops: [
              { offset: 0, color: colors.hero, opacity: 0.92 },
              { offset: 0.3, color: colors.hero, opacity: 0.45 },
              { offset: 0.55, color: colors.hero, opacity: 0.2 },
              { offset: 0.72, color: colors.background, opacity: 0.35 },
              { offset: 1, color: colors.background, opacity: 0.9 },
            ],
          },
        ]}
      />
    </View>
  );
}

export const homeHeroImage = hero;
