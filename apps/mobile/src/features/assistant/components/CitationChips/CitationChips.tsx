import { View } from 'react-native';

import { Chip, Text } from '@repo/ui';
import type { Citation } from '~/features/assistant/types';

import { useStyles } from './citation-chips.styles';

type CitationChipsProps = {
  citations: Citation[];
  onPress: (citation: Citation) => void;
};

export function CitationChips({ citations, onPress }: CitationChipsProps) {
  const styles = useStyles();
  if (citations.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Text variant="caption" muted>
        Sources
      </Text>
      <View style={styles.chips}>
        {citations.map(citation => (
          <Chip
            key={citation.id}
            label={citation.title}
            accessibilityLabel={`Source: ${citation.title}`}
            onPress={() => onPress(citation)}
            style={styles.chip}
          />
        ))}
      </View>
    </View>
  );
}
