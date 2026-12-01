import { View } from 'react-native';

import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { TimeseriesChart } from '../src/features/climate/components/TimeseriesChart';
import { ahmedabadTemperatureSeries } from '../src/test-utils/climateFixtures';

describe('TimeseriesChart', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('draws the first year label once it knows its width', () => {
    const { UNSAFE_getByType } = render(
      <TimeseriesChart
        points={ahmedabadTemperatureSeries.points}
        color="#000000"
      />
    );

    fireEvent(UNSAFE_getByType(View), 'layout', {
      nativeEvent: { layout: { width: 320 } },
    });
    // The chart library schedules a timer after mount; run it while Jest is still alive.
    act(() => {
      jest.runOnlyPendingTimers();
    });

    expect(screen.getByText('2019')).toBeOnTheScreen();
  });
});
