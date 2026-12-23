import type { ReactElement } from 'react';

import { FlatList } from 'react-native';

import type { ChatMessage, Citation } from '~/features/assistant/types';

import { MessageBubble } from '../MessageBubble/MessageBubble';

import { useStyles } from './chat-message-list.styles';

type ChatMessageListProps = {
  // Oldest first.
  messages: ChatMessage[];
  // Shown under the newest message.
  footer: ReactElement | null;
  onCitationPress: (citation: Citation) => void;
};

export function ChatMessageList({
  messages,
  footer,
  onCitationPress,
}: ChatMessageListProps) {
  const styles = useStyles();
  return (
    // Inverted, so the newest message stays in view. That makes the list's "header" its bottom.
    <FlatList<ChatMessage>
      inverted
      data={[...messages].reverse()}
      keyExtractor={message => message.id}
      renderItem={({ item }) => (
        <MessageBubble message={item} onCitationPress={onCitationPress} />
      )}
      ListHeaderComponent={footer ?? undefined}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    />
  );
}
