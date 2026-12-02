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
        granularity="year"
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

  it('keeps a baseline above the data inside the plot', () => {
    const points = [2019, 2020, 2021].map((year, index) => ({
      period: String(year),
      value: 500 + index,
      status: 'ok' as const,
      monthsWithData: 12,
      completeness: 1,
    }));
    const { UNSAFE_getByType } = render(
      <TimeseriesChart
        points={points}
        color="#000000"
        granularity="year"
        baseline={730}
      />
    );

    fireEvent(UNSAFE_getByType(View), 'layout', {
      nativeEvent: { layout: { width: 320 } },
    });
    act(() => {
      jest.runOnlyPendingTimers();
    });

    // Axis values are at most three digits; year labels are four.
    const axisValues = screen
      .queryAllByText(/^\d{1,3}$/, { includeHiddenElements: true })
      .map(node => Number(node.props.children));
    expect(Math.max(...axisValues)).toBeGreaterThanOrEqual(730);
  });

  it('fits the axis to both places when a second series is drawn', () => {
    const series = (values: number[]) =>
      values.map((value, index) => ({
        period: String(2019 + index),
        value,
        status: 'ok' as const,
        monthsWithData: 12,
        completeness: 100,
      }));
    const { UNSAFE_getByType } = render(
      <TimeseriesChart
        points={series([27.9, 28.1, 28.4])}
        secondSeries={{ points: series([29.5, 30.2, 30.0]), color: '#3B82F6' }}
        color="#000000"
        granularity="year"
        fromZero={false}
      />
    );

    fireEvent(UNSAFE_getByType(View), 'layout', {
      nativeEvent: { layout: { width: 320 } },
    });
    act(() => {
      jest.runOnlyPendingTimers();
    });

    // Steps of 1 from 27 to 31: the first place alone would have ended at 29.
    ['27', '28', '29', '30', '31'].forEach(label => {
      expect(
        screen.getByText(label, { includeHiddenElements: true })
      ).toBeOnTheScreen();
    });
  });

  it('zooms the axis to the data when it does not start at zero', () => {
    const points = [27.9, 28.1, 28.4].map((value, index) => ({
      period: String(2019 + index),
      value,
      status: 'ok' as const,
      monthsWithData: 12,
      completeness: 100,
    }));
    const { UNSAFE_getByType } = render(
      <TimeseriesChart
        points={points}
        color="#000000"
        granularity="year"
        baseline={27.65}
        fromZero={false}
      />
    );

    fireEvent(UNSAFE_getByType(View), 'layout', {
      nativeEvent: { layout: { width: 320 } },
    });
    act(() => {
      jest.runOnlyPendingTimers();
    });

    // 27.5 to 29.5 in steps of 0.5; the real values are shown, not the shifted ones.
    ['27.5', '28.0', '28.5', '29.0', '29.5'].forEach(label => {
      expect(
        screen.getByText(label, { includeHiddenElements: true })
      ).toBeOnTheScreen();
    });
    expect(
      screen.queryByText('0.0', { includeHiddenElements: true })
    ).not.toBeOnTheScreen();
  });
});
