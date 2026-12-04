import { useId } from 'react';

import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

type WarmingArrowProps = {
  width?: number;
  color: string;
  glow: string;
  // Points down-right for a cooling, flat for no change.
  direction: 'up' | 'down' | 'flat';
};

const PATHS = {
  up: {
    line: 'M4 52 C 30 50, 56 38, 76 14',
    head: 'M86 2 L 64 10 L 80 24 Z',
  },
  down: {
    line: 'M4 8 C 30 10, 56 22, 76 46',
    head: 'M86 58 L 80 36 L 64 50 Z',
  },
  flat: {
    line: 'M4 30 L 74 30',
    head: 'M88 30 L 72 20 L 72 40 Z',
  },
};

// The curved arrow between the earlier and the recent temperature. Decoration only.
export function WarmingArrow({
  width = 64,
  color,
  glow,
  direction,
}: WarmingArrowProps) {
  const id = `a${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const { line, head } = PATHS[direction];
  return (
    <Svg
      width={width}
      height={(width * 60) / 90}
      viewBox="0 0 90 60"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id={id} x1="0" y1="1" x2="1" y2="0">
          <Stop offset="0" stopColor={color} stopOpacity={0.9} />
          <Stop offset="1" stopColor={glow} />
        </LinearGradient>
      </Defs>
      <Path
        d={line}
        stroke={`url(#${id})`}
        strokeWidth={6}
        strokeLinecap="round"
        fill="none"
      />
      <Path d={head} fill={glow} />
    </Svg>
  );
}
