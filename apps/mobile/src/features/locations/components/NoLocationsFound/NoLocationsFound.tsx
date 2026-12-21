import { View } from 'react-native';

import { MapPinOff } from 'lucide-react-native';

import { Icon, Text, colors } from '@repo/ui';

import { LOCATION_LEVEL_LABELS } from '../../types';
import type { LocationLevel } from '../../types';

import { useStyles } from './no-locations-found.styles';

type NoLocationsFoundProps = {
  query: string;
  type: LocationLevel | undefined;
};

export function NoLocationsFound({ query, type }: NoLocationsFoundProps) {
  const styles = useStyles();
  const tips = [
    // A filter is the likeliest reason, and the easiest to miss.
    ...(type
      ? [`Choose “All” instead of “${LOCATION_LEVEL_LABELS[type]}”`]
      : []),
    'Check the spelling',
    'Use a city, district, state or country name',
    'Try a broader term (e.g. “Karnataka” or “India”)',
  ];

  return (
    <View style={styles.container} testID="empty-state">
      <View style={styles.badge}>
        <Icon icon={MapPinOff} size={40} color={colors.primary} />
      </View>
      <Text variant="heading" style={styles.center}>
        No locations found
      </Text>
      {query ? (
        <Text variant="body" muted style={styles.center}>
          {`We couldn't find any matches for “${query}”.`}
        </Text>
      ) : null}
      <View style={styles.tips}>
        <Text variant="body" style={styles.tipsTitle}>
          Try these instead:
        </Text>
        {tips.map(tip => (
          <Text key={tip} variant="body" muted>
            {`•  ${tip}`}
          </Text>
        ))}
      </View>
    </View>
  );
}
