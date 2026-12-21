import { TextInput, View } from 'react-native';

import { Chip, Text, colors } from '@repo/ui';

import { DEFAULT_HISTORY_PERIOD, HISTORY_CHIPS } from '../../historyPeriod';
import type { HistoryPeriodSelection } from '../../historyPeriod';

import { useStyles } from './history-period-controls.styles';

type HistoryPeriodControlsProps = {
  selection: HistoryPeriodSelection;
  onChange: (next: HistoryPeriodSelection) => void;
  // Set when the custom years are not a valid range.
  message: string | null;
};

// Yearly ranges only. Choosing a preset resets the custom years, so they never linger.
export function HistoryPeriodControls({
  selection,
  onChange,
  message,
}: HistoryPeriodControlsProps) {
  const styles = useStyles();

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {HISTORY_CHIPS.map(chip => (
          <Chip
            key={chip}
            label={chip === 'All' ? 'All (from 1951)' : chip}
            selected={selection.chip === chip}
            onPress={() =>
              onChange(
                chip === 'Custom'
                  ? { ...selection, chip }
                  : { ...DEFAULT_HISTORY_PERIOD, chip }
              )
            }
          />
        ))}
      </View>
      {selection.chip === 'Custom' ? (
        <View style={styles.row}>
          <YearInput
            label="From"
            value={selection.customFrom}
            onChangeText={customFrom => onChange({ ...selection, customFrom })}
          />
          <YearInput
            label="To"
            value={selection.customTo}
            onChangeText={customTo => onChange({ ...selection, customTo })}
          />
        </View>
      ) : null}
      {message ? (
        <Text variant="caption" style={styles.error}>
          {message}
        </Text>
      ) : null}
    </View>
  );
}

type YearInputProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
};

function YearInput({ label, value, onChangeText }: YearInputProps) {
  const styles = useStyles();
  return (
    <TextInput
      accessibilityLabel={`${label} year`}
      placeholder={`${label} (e.g. 1990)`}
      placeholderTextColor={colors.textMuted}
      value={value}
      onChangeText={onChangeText}
      keyboardType="number-pad"
      maxLength={4}
      style={styles.input}
    />
  );
}
