import type { PressableProps, StyleProp, ViewStyle } from 'react-native';
import { Pressable } from 'react-native';

import { colors } from '../../theme';
import { Icon } from '../Icon';
import type { IconGlyph } from '../Icon';
import { Text } from '../Text';

import { useStyles } from './Chip.styles';

export interface ChipProps extends Omit<PressableProps, 'style' | 'children'> {
  label: string;
  icon?: IconGlyph;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Chip({
  label,
  icon,
  selected = false,
  disabled = false,
  style,
  ...rest
}: ChipProps) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        selected ? styles.selected : styles.unselected,
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
      {...rest}>
      {icon ? (
        <Icon
          icon={icon}
          size={14}
          color={selected ? colors.card : colors.primary}
        />
      ) : null}
      <Text
        variant="caption"
        style={[styles.label, selected && styles.selectedLabel]}>
        {label}
      </Text>
    </Pressable>
  );
}
