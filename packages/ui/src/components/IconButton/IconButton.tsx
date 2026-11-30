import type { PressableProps } from 'react-native';
import { Pressable } from 'react-native';

import { colors } from '../../theme';
import { Icon } from '../Icon';
import type { IconGlyph } from '../Icon';

import { useStyles } from './IconButton.styles';

export interface IconButtonProps
  extends Omit<PressableProps, 'style' | 'children' | 'accessibilityLabel'> {
  icon: IconGlyph;
  // An icon has no text, so the name screen readers announce is required.
  label: string;
  // On/off buttons such as a heart: the icon is filled while active.
  active?: boolean;
  solid?: boolean;
  color?: string;
}

export function IconButton({
  icon,
  label,
  active = false,
  solid = false,
  color = colors.primary,
  disabled = false,
  ...rest
}: IconButtonProps) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
      {...rest}>
      <Icon icon={icon} size={22} color={color} active={active} solid={solid} />
    </Pressable>
  );
}
