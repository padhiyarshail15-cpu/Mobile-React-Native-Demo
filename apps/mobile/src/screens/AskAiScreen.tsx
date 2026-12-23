import { useEffect, useState } from 'react';

import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chip, ErrorState, Text } from '@repo/ui';
import { ChatInput } from '~/features/assistant/components/ChatInput/ChatInput';
import { ChatMessageList } from '~/features/assistant/components/ChatMessageList/ChatMessageList';
import { CitationSheet } from '~/features/assistant/components/CitationSheet/CitationSheet';
import { QuotaReachedNote } from '~/features/assistant/components/QuotaReachedNote/QuotaReachedNote';
import { SuggestedQuestions } from '~/features/assistant/components/SuggestedQuestions/SuggestedQuestions';
import { TypingIndicator } from '~/features/assistant/components/TypingIndicator/TypingIndicator';
import {
  askErrorMessage,
  canRetryAsk,
  createMessageId,
  DEFAULT_MAX_QUESTION_LENGTH,
  quotaText,
  suggestedQuestions,
  toHistory,
} from '~/features/assistant/present';
import {
  useAskAssistantMutation,
  useAssistantQuotaQuery,
} from '~/features/assistant/queries';
import type { Citation } from '~/features/assistant/types';
import { useSelectedLocationStore } from '~/features/locations/selectedLocationStore';
import { presentWarming } from '~/features/warming/present';
import { useWarmingQuery } from '~/features/warming/queries';
import type { MainTabParamList } from '~/navigation/types';
import { useAssistantStore } from '~/store/assistant.store';

import { useStyles } from './AskAiScreen.styles';

type AskAiScreenProps = BottomTabScreenProps<MainTabParamList, 'AskAi'>;

export default function AskAiScreen({ navigation, route }: AskAiScreenProps) {
  const styles = useStyles();
  const selected = useSelectedLocationStore(store => store.selected);
  const warming = useWarmingQuery(selected?.id ?? null);
  const messages = useAssistantStore(store => store.messages);
  const addMessage = useAssistantStore(store => store.addMessage);
  const clearMessages = useAssistantStore(store => store.clearMessages);
  const deviceToken = useAssistantStore(store => store.deviceToken);
  const quota = useAssistantQuotaQuery(deviceToken);
  const ask = useAskAssistantMutation();
  const limitReached = quota.data?.remaining === 0;
  const maxLength =
    quota.data?.maxQuestionLength ?? DEFAULT_MAX_QUESTION_LENGTH;
  const [draft, setDraft] = useState('');
  const [openSource, setOpenSource] = useState<Citation | null>(null);

  // A question sent here by another screen goes into the input, for the user to send.
  const prefill = route.params?.prefill;
  useEffect(() => {
    if (prefill) {
      setDraft(prefill);
      navigation.setParams({ prefill: undefined });
    }
  }, [navigation, prefill]);

  const send = (text: string) => {
    const question = text.trim();
    if (question.length < 3 || ask.isPending || limitReached) {
      return;
    }
    addMessage({ id: createMessageId(), role: 'user', text: question });
    setDraft('');
    ask.mutate({
      question,
      locationId: selected?.id,
      history: toHistory(messages),
    });
  };

  const last = messages[messages.length - 1];
  const followUps = last?.role === 'assistant' ? last.followUps : [];

  let footer = null;
  if (ask.isPending) {
    footer = <TypingIndicator />;
  } else if (ask.isError && last?.role === 'user') {
    const { variables, error } = ask;
    footer = (
      <ErrorState
        message={askErrorMessage(error)}
        onRetry={canRetryAsk(error) ? () => ask.mutate(variables) : undefined}
      />
    );
  } else if (followUps.length > 0) {
    footer = (
      <SuggestedQuestions
        questions={followUps}
        disabled={limitReached}
        onSelect={send}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <View style={styles.fill}>
            <Text variant="title" accessibilityRole="header">
              Ask Climate AI
            </Text>
            <Text variant="caption" muted>
              {selected ? `About ${selected.name}. ` : ''}AI answers can be
              wrong, so check the sources.
            </Text>
            {quota.data ? (
              <Text variant="caption" muted>
                {quotaText(quota.data)}
              </Text>
            ) : null}
          </View>
          {messages.length > 0 ? (
            <Chip
              label="Clear"
              accessibilityLabel="Clear chat history"
              disabled={ask.isPending}
              onPress={() => {
                ask.reset();
                clearMessages();
              }}
            />
          ) : null}
        </View>

        {messages.length === 0 ? (
          <ScrollView
            style={styles.fill}
            contentContainerStyle={styles.empty}
            keyboardShouldPersistTaps="handled">
            <Text muted>Try one of these, or type your own question.</Text>
            <SuggestedQuestions
              questions={suggestedQuestions(
                selected?.name ?? null,
                warming.data ? presentWarming(warming.data) : null
              )}
              disabled={ask.isPending || limitReached}
              onSelect={send}
            />
          </ScrollView>
        ) : (
          <View style={styles.fill}>
            <ChatMessageList
              messages={messages}
              footer={footer}
              onCitationPress={setOpenSource}
            />
          </View>
        )}

        {limitReached && quota.data ? (
          <QuotaReachedNote quota={quota.data} />
        ) : (
          <ChatInput
            value={draft}
            busy={ask.isPending}
            maxLength={maxLength}
            onChangeText={setDraft}
            onSend={() => send(draft)}
          />
        )}
      </KeyboardAvoidingView>
      {openSource ? (
        <CitationSheet
          citation={openSource}
          onClose={() => setOpenSource(null)}
        />
      ) : null}
    </SafeAreaView>
  );
}
