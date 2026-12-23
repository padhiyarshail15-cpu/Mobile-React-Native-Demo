import { View } from 'react-native';

import { Text } from '@repo/ui';
import type { ChatMessage, Citation } from '~/features/assistant/types';

import { CitationChips } from '../CitationChips/CitationChips';
import { LimitationsNote } from '../LimitationsNote/LimitationsNote';

import { useStyles } from './message-bubble.styles';

type MessageBubbleProps = {
  message: ChatMessage;
  onCitationPress: (citation: Citation) => void;
};

export function MessageBubble({
  message,
  onCitationPress,
}: MessageBubbleProps) {
  const styles = useStyles();

  if (message.role === 'user') {
    return (
      <View style={[styles.bubble, styles.user]}>
        <Text style={styles.userText}>{message.text}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.bubble, styles.assistant]}>
      <Text selectable>{message.answer}</Text>
      <LimitationsNote
        limitations={message.limitations}
        sufficientEvidence={message.sufficientEvidence}
      />
      <CitationChips citations={message.citations} onPress={onCitationPress} />
    </View>
  );
}
