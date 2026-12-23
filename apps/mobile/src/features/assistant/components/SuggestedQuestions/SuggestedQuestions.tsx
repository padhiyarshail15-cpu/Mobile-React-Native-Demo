import { View } from 'react-native';

import { Chip } from '@repo/ui';

import { useStyles } from './suggested-questions.styles';

type SuggestedQuestionsProps = {
  questions: string[];
  disabled: boolean;
  onSelect: (question: string) => void;
};

export function SuggestedQuestions({
  questions,
  disabled,
  onSelect,
}: SuggestedQuestionsProps) {
  const styles = useStyles();
  return (
    <View style={styles.container}>
      {questions.map(question => (
        <Chip
          key={question}
          label={question}
          disabled={disabled}
          onPress={() => onSelect(question)}
          style={styles.chip}
        />
      ))}
    </View>
  );
}
