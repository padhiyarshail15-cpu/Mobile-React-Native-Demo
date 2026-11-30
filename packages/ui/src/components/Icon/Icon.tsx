import type { ComponentType } from 'react';

import { View } from 'react-native';

import { colors } from '../../theme';

// The props every icon we use understands. lucide-react-native icons satisfy this,
// and so does any other SVG icon component, which keeps the SVG library out of @repo/ui.
export interface IconGlyphProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
  fill?: string;
  fillOpacity?: number;
}

export type IconGlyph = ComponentType<IconGlyphProps>;

export interface IconProps {
  icon: IconGlyph;
  size?: number;
  color?: string;
  // Outline when inactive, tinted fill when active.
  active?: boolean;
  // With `active`: a solid fill instead of a tint (a saved heart).
  solid?: boolean;
}

// Icons are decoration: the button or tab that holds them carries the accessible name.
export function Icon({
  icon: Glyph,
  size = 20,
  color = colors.text,
  active = false,
  solid = false,
}: IconProps) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none">
      <Glyph
        size={size}
        color={color}
        strokeWidth={2}
        fill={active ? color : 'none'}
        fillOpacity={active ? (solid ? 1 : 0.2) : undefined}
      />
    </View>
  );
}
