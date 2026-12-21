import { useId, useState } from 'react';

import { StyleSheet, Text, View } from 'react-native';

import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Text as SvgText,
  TSpan,
} from 'react-native-svg';

import { fonts } from '@repo/ui';

type GradientNumberProps = {
  // The final number. The width is measured from it, so it stays still while counting up.
  value: string;
  // What to draw now, when that differs from the final number.
  shownValue?: string;
  unit: string;
  fontSize: number;
  // Top and bottom colour of the vertical gradient.
  from: string;
  to: string;
};

// Inter's ascender is 0.96875 em: the baseline sits that far below the top of a line of text.
const ASCENDER = 0.96875;
const UNIT_SCALE = 0.62;
const SLACK = 0.12;

// A big number painted with a vertical gradient (SVG text, as React Native text cannot take a gradient).
// An invisible copy in normal text measures the width first, so the SVG is exactly as wide as the number.
export function GradientNumber({
  value,
  shownValue = value,
  unit,
  fontSize,
  from,
  to,
}: GradientNumberProps) {
  const id = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [size, setSize] = useState<{ width: number; height: number } | null>(
    null
  );

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <View style={styles.measureBox}>
        <Text
          style={[styles.measure, { fontSize }]}
          onLayout={event => {
            const { width, height } = event.nativeEvent.layout;
            setSize({
              // SVG text can run a little wider than the measured text, which cut off the "C".
              width: Math.ceil(width + fontSize * SLACK),
              height: Math.ceil(height),
            });
          }}>
          {value}
          <Text style={{ fontSize: fontSize * UNIT_SCALE }}>{unit}</Text>
        </Text>
      </View>
      {size ? (
        <Svg width={size.width} height={size.height}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0.15" stopColor={from} />
              <Stop offset="0.85" stopColor={to} />
            </LinearGradient>
          </Defs>
          <SvgText
            x={0}
            y={fontSize * ASCENDER}
            fill={`url(#${id})`}
            // react-native-svg finds fonts by family and weight, not by PostScript name.
            fontFamily="Inter"
            fontWeight="700"
            fontSize={fontSize}>
            <TSpan>{shownValue}</TSpan>
            <TSpan fontSize={fontSize * UNIT_SCALE}>{unit}</TSpan>
          </SvgText>
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Wider than any number, so the measured text is never wrapped or squeezed by its parent.
  measureBox: {
    position: 'absolute',
    width: 500,
    flexDirection: 'row',
    opacity: 0,
  },
  measure: {
    fontFamily: fonts.bold,
  },
});
