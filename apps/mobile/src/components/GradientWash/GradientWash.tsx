import { useState } from 'react';

import { StyleSheet, View } from 'react-native';

import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

// A colour wash drawn over a photo: one gradient between the given stops, filling its parent.
type Wash = {
  // Gradient direction in the 0-1 box, e.g. top to bottom is (0, 0) → (0, 1).
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stops: Array<{ offset: number; color: string; opacity: number }>;
};

type GradientWashProps = {
  id: string;
  washes: Wash[];
};

// The SVG gets its size in points from onLayout: a percentage size is not updated when the parent
// grows later (the warming card grows once its big number has been measured).
export function GradientWash({ id, washes }: GradientWashProps) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(
    null
  );
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={event => {
        const { width, height } = event.nativeEvent.layout;
        setSize({ width, height });
      }}>
      {size ? (
        <Svg width={size.width} height={size.height}>
          <Defs>
            {washes.map((wash, index) => (
              <LinearGradient
                key={index}
                id={`${id}${index}`}
                x1={wash.x1}
                y1={wash.y1}
                x2={wash.x2}
                y2={wash.y2}>
                {wash.stops.map(stop => (
                  <Stop
                    key={stop.offset}
                    offset={stop.offset}
                    stopColor={stop.color}
                    stopOpacity={stop.opacity}
                  />
                ))}
              </LinearGradient>
            ))}
          </Defs>
          {washes.map((_, index) => (
            <Rect
              key={index}
              x={0}
              y={0}
              width={size.width}
              height={size.height}
              fill={`url(#${id}${index})`}
            />
          ))}
        </Svg>
      ) : null}
    </View>
  );
}
