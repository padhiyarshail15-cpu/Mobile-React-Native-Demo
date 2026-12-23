import { TextInput, View } from 'react-native';

import { SendHorizontal } from 'lucide-react-native';

import { IconButton, Text, colors } from '@repo/ui';

import { useStyles } from './chat-input.styles';

type ChatInputProps = {
  value: string;
  busy: boolean;
  maxLength: number;
  onChangeText: (value: string) => void;
  onSend: () => void;
};

export function ChatInput({
  value,
  busy,
  maxLength,
  onChangeText,
  onSend,
}: ChatInputProps) {
  const styles = useStyles();
  const nearLimit = value.length >= maxLength * 0.9;
  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder="Ask about warming where you live"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Your question"
          maxLength={maxLength}
          multiline
        />
        <IconButton
          icon={SendHorizontal}
          label="Send question"
          disabled={busy || value.trim().length < 3}
          onPress={onSend}
        />
      </View>
      <Text
        variant="caption"
        muted={!nearLimit}
        style={[styles.counter, nearLimit && styles.counterNearLimit]}
        accessibilityLabel={`${value.length} of ${maxLength} characters used`}>
        {value.length}/{maxLength}
      </Text>
    </View>
  );
}
