import { useEffect, useState } from 'react';

import type { Animated } from 'react-native';

// How far the progress is between start and end, as 0 to 1, for text that counts up.
export function useProgressFraction(
  progress: Animated.Value,
  start: number,
  end: number
): number {
  const [fraction, setFraction] = useState(0);

  useEffect(() => {
    const id = progress.addListener(({ value }) => {
      setFraction(Math.min(1, Math.max(0, (value - start) / (end - start))));
    });
    return () => progress.removeListener(id);
  }, [progress, start, end]);

  return fraction;
}
