import { Pressable, TextInput, View } from 'react-native';

import { CircleX, Search } from 'lucide-react-native';

import { Icon, colors } from '@repo/ui';

import { useStyles } from './search-input.styles';

type SearchInputProps = {
  value: string;
  onChangeText: (text: string) => void;
};

export function SearchInput({ value, onChangeText }: SearchInputProps) {
  const styles = useStyles();
  return (
    <View style={styles.container}>
      <Icon icon={Search} color={colors.primary} />
      <TextInput
        accessibilityLabel="Search locations"
        placeholder="Search a city, state or country"
        placeholderTextColor={colors.textMuted}
        value={value}
        onChangeText={onChangeText}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        maxLength={100}
        style={styles.input}
      />
      {value.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          onPress={() => onChangeText('')}
          hitSlop={12}>
          <Icon icon={CircleX} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}
