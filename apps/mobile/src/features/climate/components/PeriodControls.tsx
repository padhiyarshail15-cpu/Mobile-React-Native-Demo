import { TextInput, View } from 'react-native';

import { Chip, Text, colors } from '@repo/ui';

import { DEFAULT_PERIOD, PERIOD_CHIPS, isMonthly } from '../periodRange';
import type { PeriodSelection } from '../periodRange';

import { useStyles } from './PeriodControls.styles';

type PeriodControlsProps = {
  selection: PeriodSelection;
  onChange: (next: PeriodSelection) => void;
  // Set when the custom years are not a valid range.
  message: string | null;
};

export function PeriodControls({
  selection,
  onChange,
  message,
}: PeriodControlsProps) {
  const styles = useStyles();
  const monthly = isMonthly(selection);

  // Monthly is the 1Y range (the latest 12 months); every other chip is a yearly range.
  // Choosing one control moves the other, so they never disagree.
  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Chip
          label="Monthly"
          selected={monthly}
          onPress={() => onChange({ ...selection, chip: '1Y' })}
        />
        <Chip
          label="Yearly"
          selected={!monthly}
          onPress={() =>
            onChange(
              monthly ? { ...selection, chip: DEFAULT_PERIOD.chip } : selection
            )
          }
        />
      </View>
      <View style={styles.row}>
        {PERIOD_CHIPS.map(chip => (
          <Chip
            key={chip}
            label={chip}
            selected={selection.chip === chip}
            onPress={() => onChange({ ...selection, chip })}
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
