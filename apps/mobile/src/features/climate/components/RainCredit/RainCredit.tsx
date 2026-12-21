import { Linking, Pressable, View } from 'react-native';

import { Text } from '@repo/ui';

import { useStyles } from './rain-credit.styles';

const LINKS = [
  {
    label: 'CRU TS rain data',
    url: 'https://crudata.uea.ac.uk/cru/data/hrg/',
  },
  {
    label: 'ODbL licence',
    url: 'https://opendatacommons.org/licenses/odbl/1-0/',
  },
];

// The credit the rain data's licence (ODbL) requires: who made it, and links to it and the licence.
export function RainCredit() {
  const styles = useStyles();
  return (
    <View>
      <View style={styles.links}>
        {LINKS.map(({ label, url }) => (
          <Pressable
            key={url}
            style={styles.link}
            accessibilityRole="link"
            onPress={() => {
              Linking.openURL(url).catch(() => undefined);
            }}>
            <Text variant="caption" style={styles.linkText}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text variant="caption" muted>
        Rain: CRU TS v4.10, Climatic Research Unit, University of East Anglia,
        added up to years by this app.
      </Text>
    </View>
  );
}
