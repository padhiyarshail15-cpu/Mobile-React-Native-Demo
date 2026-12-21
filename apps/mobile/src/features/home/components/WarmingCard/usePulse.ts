import { useEffect, useState } from 'react';

import { AccessibilityInfo, Animated } from 'react-native';

// A slow fade in and out for the loading placeholder. It stays still with Reduce Motion on.
export function usePulse(): Animated.Value {
  const [opacity] = useState(() => new Animated.Value(0.5));

  useEffect(() => {
    let cancelled = false;
    let animation: Animated.CompositeAnimation | null = null;
    const step = (toValue: number) =>
      Animated.timing(opacity, {
        toValue,
        duration: 700,
        useNativeDriver: true,
      });
    AccessibilityInfo.isReduceMotionEnabled().then(
      reduceMotion => {
        if (cancelled || reduceMotion) {
          return;
        }
        animation = Animated.loop(Animated.sequence([step(1), step(0.5)]));
        animation.start();
      },
      () => undefined
    );
    return () => {
      cancelled = true;
      animation?.stop();
    };
  }, [opacity]);

  return opacity;
}
