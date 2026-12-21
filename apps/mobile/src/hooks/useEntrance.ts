import { useEffect, useMemo } from 'react';

import { AccessibilityInfo, Animated, Easing } from 'react-native';

type EntranceOptions = {
  duration: number;
  // Off while there is nothing to draw yet.
  enabled?: boolean;
  // Off when JavaScript needs the value on each frame, for example to count a number up.
  useNativeDriver?: boolean;
};

// A value that goes from 0 to 1 once, and again only when the key changes. Each element of the
// entrance takes its own slice of it with interpolate. With Reduce Motion on it is 1 at once.
export function useEntrance(
  key: string,
  { duration, enabled = true, useNativeDriver = true }: EntranceOptions
): Animated.Value {
  const entrance = useMemo(
    () => ({ key, progress: new Animated.Value(0) }),
    [key]
  );

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    const { progress } = entrance;
    let cancelled = false;
    let animation: Animated.CompositeAnimation | null = null;
    const run = (reduceMotion: boolean) => {
      if (cancelled) {
        return;
      }
      if (reduceMotion) {
        progress.setValue(1);
        return;
      }
      animation = Animated.timing(progress, {
        toValue: 1,
        duration,
        easing: Easing.linear,
        useNativeDriver,
      });
      animation.start();
    };
    AccessibilityInfo.isReduceMotionEnabled().then(run, () => run(false));
    return () => {
      cancelled = true;
      animation?.stop();
    };
  }, [entrance, enabled, duration, useNativeDriver]);

  return entrance.progress;
}
