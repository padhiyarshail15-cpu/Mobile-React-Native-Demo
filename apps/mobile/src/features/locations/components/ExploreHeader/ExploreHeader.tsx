import type { ReactNode } from 'react';

import { Image, View } from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text, colors, spacing } from '@repo/ui';
import { GradientWash } from '~/components/GradientWash/GradientWash';

import hills from '../../../../../assets/images/explore-hills.jpg';
import { SearchInput } from '../SearchInput/SearchInput';

import { useStyles } from './explore-header.styles';

type ExploreHeaderProps = {
  query: string;
  onChangeQuery: (text: string) => void;
  // A button at the end of the title line.
  action?: ReactNode;
};

// The title and search box over a photo that runs up behind the status bar. A light wash keeps the
// dark title readable, and the bottom fades into the page.
export function ExploreHeader({
  query,
  onChangeQuery,
  action,
}: ExploreHeaderProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  return (
    <View>
      <Image
        source={hills}
        style={styles.photo}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
      <GradientWash
        id="exploreHeader"
        washes={[
          {
            x1: 0,
            y1: 0,
            x2: 0,
            y2: 1,
            stops: [
              { offset: 0, color: colors.background, opacity: 0.6 },
              { offset: 0.5, color: colors.background, opacity: 0.35 },
              { offset: 0.75, color: colors.background, opacity: 0.1 },
              { offset: 1, color: colors.background, opacity: 1 },
            ],
          },
        ]}
      />
      <View style={[styles.content, { paddingTop: insets.top + spacing.sm }]}>
        <View style={styles.titleRow}>
          <Text
            variant="title"
            accessibilityRole="header"
            numberOfLines={1}
            style={styles.title}>
            Explore Locations
          </Text>
          {action ? <View style={styles.action}>{action}</View> : null}
        </View>
        <SearchInput value={query} onChangeText={onChangeQuery} />
      </View>
    </View>
  );
}
