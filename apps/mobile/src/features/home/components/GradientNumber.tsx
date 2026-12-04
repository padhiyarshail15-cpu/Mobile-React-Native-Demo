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
  value: string;
  unit: string;
  fontSize: number;
  // Top and bottom colour of the vertical gradient.
  from: string;
  to: string;
};

// Inter's ascender is 0.96875 em: the baseline sits that far below the top of a line of text.
const ASCENDER = 0.96875;
const UNIT_SCALE = 0.62;

// A big number painted with a vertical gradient (SVG text, as React Native text cannot take a gradient).
// An invisible copy in normal text measures the width first, so the SVG is exactly as wide as the number.
export function GradientNumber({
  value,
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
      <Text
        style={[styles.measure, { fontSize }]}
        onLayout={event => {
          const { width, height } = event.nativeEvent.layout;
          setSize({ width: Math.ceil(width) + 2, height: Math.ceil(height) });
        }}>
        {value}
        <Text style={{ fontSize: fontSize * UNIT_SCALE }}>{unit}</Text>
      </Text>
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
            <TSpan>{value}</TSpan>
            <TSpan fontSize={fontSize * UNIT_SCALE}>{unit}</TSpan>
          </SvgText>
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  measure: {
    position: 'absolute',
    opacity: 0,
    fontFamily: fonts.bold,
  },
});
