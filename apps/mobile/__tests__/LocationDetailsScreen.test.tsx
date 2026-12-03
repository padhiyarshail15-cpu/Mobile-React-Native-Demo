import { Linking, Share } from 'react-native';

import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ApiError } from '../src/api/errorMapper';
import {
  getClimateIndicators,
  getClimateTimeseries,
} from '../src/features/climate/climateService';
import { useSavedStore } from '../src/features/locations/savedStore';
import type { Location } from '../src/features/locations/types';
import type { LocationDetailsTab } from '../src/navigation/types';
import LocationDetailsScreen, {
  type LocationDetailsScreenProps,
} from '../src/screens/LocationDetailsScreen';
import {
  ahmedabadIndicators,
  ahmedabadTemperatureSeries,
  withUnavailable,
} from '../src/test-utils/climateFixtures';
import { renderWithProviders } from '../src/test-utils/renderWithProviders';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

jest.mock('../src/features/climate/climateService', () => ({
  getClimateIndicators: jest.fn(),
  getClimateTimeseries: jest.fn(),
}));

const mockedIndicators = getClimateIndicators as jest.MockedFunction<
  typeof getClimateIndicators
>;
const mockedTimeseries = getClimateTimeseries as jest.MockedFunction<
  typeof getClimateTimeseries
>;

const ahmedabad: Location = {
  id: 1,
  name: 'Ahmedabad',
  level: 'city',
  countryCode: 'IN',
  admin1: 'Gujarat',
  lat: 23.02,
  lon: 72.57,
  region: 'West India',
  isPopular: true,
  representativeNote: null,
  coordinateSource: 'Seed data',
};

function renderDetails(
  location: Location = ahmedabad,
  navigate: jest.Mock = jest.fn(),
  initialTab?: LocationDetailsTab
) {
  const route = {
    key: 'LocationDetails',
    name: 'LocationDetails',
    params: { location, initialTab },
  } as LocationDetailsScreenProps['route'];
  renderWithProviders(
    <LocationDetailsScreen
      route={route}
      navigation={
        { navigate } as unknown as LocationDetailsScreenProps['navigation']
      }
    />
  );
}

describe('LocationDetailsScreen', () => {
  beforeEach(() => {
    mockedIndicators.mockReset();
    mockedIndicators.mockResolvedValue(ahmedabadIndicators);
    mockedTimeseries.mockReset();
    mockedTimeseries.mockResolvedValue(ahmedabadTemperatureSeries);
    useSavedStore.setState({ saved: [] });
  });

  it('asks the API for the location in the route', async () => {
    renderDetails({ ...ahmedabad, id: 7 });

    await screen.findByText('Climate Insight');

    expect(mockedIndicators).toHaveBeenCalledWith(7, expect.anything());
  });

  it('shows the place name straight away, before the data arrives', () => {
    mockedIndicators.mockReturnValue(new Promise(() => {}));
    renderDetails();

    expect(screen.getByText('Ahmedabad')).toBeOnTheScreen();
    expect(screen.getByText('City')).toBeOnTheScreen();
  });

  it('opens on the tab it was asked to, such as History from Home', async () => {
    renderDetails(ahmedabad, jest.fn(), 'history');

    expect(
      await screen.findByText(
        'Each year is compared with the 1991–2020 baseline.'
      )
    ).toBeOnTheScreen();
    expect(screen.queryByText('Climate Insight')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'History', selected: true })
    ).toBeOnTheScreen();
  });

  it('opens on Overview when no tab is given', async () => {
    renderDetails();

    expect(await screen.findByText('Climate Insight')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Overview', selected: true })
    ).toBeOnTheScreen();
  });

  it('opens Compare from this place, starting with it as the first place', async () => {
    const navigate = jest.fn();
    renderDetails(ahmedabad, navigate);
    await screen.findByText('Climate Insight');

    fireEvent.press(
      screen.getByRole('button', { name: 'Compare with another place' })
    );

    expect(navigate).toHaveBeenCalledWith('Compare', { first: ahmedabad });
  });

  it('shows the loading state first', () => {
    mockedIndicators.mockReturnValue(new Promise(() => {}));
    renderDetails();

    expect(screen.getByTestId('loading-state')).toBeOnTheScreen();
  });

  it('shows the error message and retries on press', async () => {
    mockedIndicators.mockRejectedValueOnce(
      new ApiError('not_found', 'Location not found', 404, 'LOCATION_NOT_FOUND')
    );
    renderDetails();

    expect(await screen.findByText('Location not found')).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('Climate Insight')).toBeOnTheScreen();
  });

  describe('Overview tab', () => {
    it('opens on Overview with the temperature, insight and four tiles', async () => {
      renderDetails();

      expect(await screen.findByText('29.4 °C')).toBeOnTheScreen();
      expect(
        screen.getByText(ahmedabadIndicators.insight as string)
      ).toBeOnTheScreen();
      expect(screen.getByText('644 mm')).toBeOnTheScreen();
      expect(screen.getByText('−82 mm vs 1991–2020')).toBeOnTheScreen();
      expect(screen.getByText('50%')).toBeOnTheScreen();
      expect(screen.getByText('3.7 m/s')).toBeOnTheScreen();
      expect(screen.getByText('5.8 kWh/m²/day')).toBeOnTheScreen();
    });

    it('shows Unavailable for a variable with no data, not a zero', async () => {
      mockedIndicators.mockResolvedValue(
        withUnavailable(ahmedabadIndicators, 'wind')
      );
      renderDetails();

      await screen.findByText('Climate Insight');

      expect(screen.getByText('Unavailable')).toBeOnTheScreen();
      expect(screen.queryByText('0 m/s')).toBeNull();
    });
  });

  describe('History tab', () => {
    async function openHistory() {
      renderDetails();
      fireEvent.press(await screen.findByRole('button', { name: 'History' }));
      await waitFor(() =>
        expect(screen.queryAllByText('Loading chart…')).toHaveLength(0)
      );
    }

    it('shows the last complete year against the baseline', async () => {
      await openHistory();

      expect(
        screen.getByText('26.7 °C (−0.9 °C vs 1991–2020)')
      ).toBeOnTheScreen();
      expect(screen.getByText('Apr · 33.5 °C')).toBeOnTheScreen();
      expect(screen.getByText('Jan · 19.6 °C')).toBeOnTheScreen();
    });

    it('shows the trend per decade and says how it was computed', async () => {
      await openHistory();

      expect(
        screen.getByText('−0.13 °C per decade (1981–2025)')
      ).toBeOnTheScreen();
      expect(screen.getAllByText(/Straight-line fit/).length).toBeGreaterThan(
        0
      );
    });

    it('says so when a variable has no data', async () => {
      mockedIndicators.mockResolvedValue(
        withUnavailable(ahmedabadIndicators, 'solar', 'baseline_incomplete')
      );
      await openHistory();

      expect(
        screen.getByText(
          'The 1991–2020 baseline needs every year complete, and some are missing here.'
        )
      ).toBeOnTheScreen();
    });

    it('asks for the last ten years of each available variable, yearly', async () => {
      mockedIndicators.mockResolvedValue(
        withUnavailable(ahmedabadIndicators, 'solar')
      );
      await openHistory();

      const currentYear = new Date().getUTCFullYear();
      expect(mockedTimeseries).toHaveBeenCalledWith(
        {
          locationId: 1,
          variable: 'temperature',
          granularity: 'year',
          from: currentYear - 9,
          to: currentYear,
        },
        expect.anything()
      );
      expect(mockedTimeseries).toHaveBeenCalledTimes(4);
      expect(mockedTimeseries).not.toHaveBeenCalledWith(
        expect.objectContaining({ variable: 'solar' }),
        expect.anything()
      );
    });

    it('draws the baseline and says what the dashed line is', async () => {
      await openHistory();

      expect(
        screen.getAllByText('Dashed line: 1991–2020 average.').length
      ).toBeGreaterThan(0);
    });

    it('labels each chart with its unit, explains gaps, and names the source', async () => {
      await openHistory();

      expect(screen.getAllByText('Yearly average (°C)').length).toBeGreaterThan(
        0
      );
      expect(
        screen.getAllByText(
          '2 years do not have all 12 months of data and are left out of the line.'
        ).length
      ).toBeGreaterThan(0);
      expect(
        screen.getAllByText(
          'Source: NASA POWER · Reanalysis · data Jan 2019 – Dec 2023'
        ).length
      ).toBeGreaterThan(0);
    });

    it('gives a yearly takeaway against the baseline', async () => {
      await openHistory();

      expect(
        screen.getAllByText('Highest 2023: 28.4 °C. Lowest 2019: 27.9 °C.')
          .length
      ).toBeGreaterThan(0);
      expect(
        screen.getAllByText(/^Latest 2023 is \+0\.[78] °C vs 1991–2020\.$/)
          .length
      ).toBeGreaterThan(0);
    });

    it('asks for the chosen chip range when 5Y is pressed', async () => {
      await openHistory();
      fireEvent.press(screen.getByRole('button', { name: '5Y' }));

      const currentYear = new Date().getUTCFullYear();
      await waitFor(() =>
        expect(mockedTimeseries).toHaveBeenCalledWith(
          expect.objectContaining({
            granularity: 'year',
            from: currentYear - 4,
            to: currentYear,
          }),
          expect.anything()
        )
      );
    });

    // Two years of months, but the last two months have no data yet.
    function monthlySeries(monthly: { month: number; value: number }[] | null) {
      const points = Array.from({ length: 24 }, (_, index) => {
        const value = index < 22 ? 20 + index : null;
        return {
          period: `${2025 + Math.floor(index / 12)}-${String(
            (index % 12) + 1
          ).padStart(2, '0')}`,
          value,
          status: value === null ? ('missing' as const) : ('ok' as const),
          monthsWithData: value === null ? 0 : 1,
          completeness: value === null ? 0 : 100,
        };
      });
      return {
        ...ahmedabadTemperatureSeries,
        granularity: 'month' as const,
        baseline: { period: '1991–2020', value: 20, years: 30, monthly },
        points,
      };
    }

    it('Monthly shows the latest 12 months that have data', async () => {
      await openHistory();

      mockedTimeseries.mockResolvedValue(monthlySeries(null));
      fireEvent.press(screen.getByRole('button', { name: 'Monthly' }));

      const currentYear = new Date().getUTCFullYear();
      await waitFor(() =>
        expect(mockedTimeseries).toHaveBeenCalledWith(
          expect.objectContaining({
            granularity: 'month',
            from: currentYear - 1,
            to: currentYear,
          }),
          expect.anything()
        )
      );
      // Every chart keeps its old yearly view until its own monthly answer arrives, so wait
      // for all five before checking what is gone.
      await waitFor(
        () =>
          expect(
            screen.getAllByText(
              'Showing Nov 2025 – Oct 2026, ending at the latest month with data.'
            )
          ).toHaveLength(5),
        { timeout: 5000 }
      );
      expect(
        screen.getByText(
          'Monthly values for the latest 12 months, against the 1991–2020 average for each month.'
        )
      ).toBeOnTheScreen();
      expect(screen.queryByText(/Dashed line/)).toBeNull();
    });

    it('Monthly draws each month against its own baseline and says so', async () => {
      await openHistory();

      // Every calendar month has a baseline of 20, so October 2026 (41) is +21.0 °C.
      const monthly = Array.from({ length: 12 }, (_, i) => ({
        month: i + 1,
        value: 20,
      }));
      mockedTimeseries.mockResolvedValue(monthlySeries(monthly));
      fireEvent.press(screen.getByRole('button', { name: 'Monthly' }));

      // Every variable rounds its own way (+21, +21.0, +21.00), but all five say the same thing.
      await waitFor(
        () =>
          expect(
            screen.getAllByText(
              /^Latest Oct 2026 is \+21(\.0+)? °C vs the 1991–2020 Oct average\.$/
            )
          ).toHaveLength(5),
        { timeout: 5000 }
      );
      expect(
        screen.getAllByText('Dashed line: 1991–2020 average for each month.')
      ).toHaveLength(5);
    });

    it('opens Metric details for this place from the History tab', async () => {
      const navigate = jest.fn();
      renderDetails(ahmedabad, navigate);
      fireEvent.press(await screen.findByRole('button', { name: 'History' }));

      fireEvent.press(screen.getByRole('button', { name: 'Metric details' }));

      expect(navigate).toHaveBeenCalledWith('MetricDetails', {
        location: ahmedabad,
      });
    });

    it('explains a bad custom range and asks for nothing new', async () => {
      await openHistory();
      fireEvent.press(screen.getByRole('button', { name: 'Custom' }));
      fireEvent.changeText(screen.getByLabelText('From year'), '2010');
      fireEvent.changeText(screen.getByLabelText('To year'), '2000');

      expect(
        screen.getByText('From must be on or before To.')
      ).toBeOnTheScreen();
      expect(screen.queryByText('Loading chart…')).not.toBeOnTheScreen();
    });

    it('says the chart could not be loaded when the series fails', async () => {
      mockedTimeseries.mockRejectedValue(new Error('network down'));
      await openHistory();

      expect(
        (await screen.findAllByText('The chart could not be loaded.')).length
      ).toBeGreaterThan(0);
    });
  });

  describe('Metrics tab', () => {
    async function openMetrics() {
      renderDetails();
      fireEvent.press(await screen.findByRole('button', { name: 'Metrics' }));
    }

    it('shows current, baseline and data range for each variable', async () => {
      await openMetrics();

      // One row in the numbers card and one in the source panel, for each of the 5 variables.
      expect(screen.getAllByText('Baseline').length).toBe(10);
      expect(screen.getByText('27.7 °C (1991–2020)')).toBeOnTheScreen();
      expect(screen.getByText('29.4 °C, anomaly +0.8 °C')).toBeOnTheScreen();
      // The wind baseline is 3.54525: rounded once it reads 3.5. Rounded to 3.55 first, it would read 3.6.
      expect(screen.getByText('3.5 m/s (1991–2020)')).toBeOnTheScreen();
      // Once in the numbers card and once in the source panel.
      expect(screen.getAllByText('Jan 1981 – Oct 2026').length).toBe(8);
      // Solar starts in 1984 and ends in July.
      expect(screen.getAllByText('Jan 1984 – Jul 2026').length).toBe(2);
    });

    it('shows a source panel with type, resolution, retrieval date and limitations', async () => {
      await openMetrics();

      expect(
        screen.getByLabelText('Source for Source · Temperature')
      ).toBeOnTheScreen();
      expect(screen.getAllByText('NASA POWER · Reanalysis').length).toBe(4);
      expect(
        screen.getByText('NASA POWER · Satellite-derived')
      ).toBeOnTheScreen();
      expect(screen.getAllByText('26 Nov 2026 · API v2.10.1').length).toBe(5);
      expect(screen.getAllByText('1° × 1° grid cell').length).toBe(1);
      expect(
        screen.getAllByText(
          '• Each value is an average over a grid cell, not a reading at a point.'
        ).length
      ).toBeGreaterThan(0);
    });

    it('opens the documentation link in the browser', async () => {
      const openURL = jest
        .spyOn(Linking, 'openURL')
        .mockResolvedValue(undefined);
      await openMetrics();

      fireEvent.press(
        screen.getAllByRole('button', { name: 'Open source documentation' })[0]
      );

      expect(openURL).toHaveBeenCalledWith(
        'https://power.larc.nasa.gov/docs/services/api/temporal/monthly/'
      );
    });
  });

  describe('Save (heart)', () => {
    it('saves the place and shows it as saved', async () => {
      renderDetails();
      await screen.findByText('Climate Insight');

      fireEvent.press(screen.getByRole('button', { name: 'Save location' }));

      expect(useSavedStore.getState().saved).toEqual([ahmedabad]);
      expect(
        screen.getByRole('button', { name: 'Remove from saved' })
      ).toBeSelected();
    });

    it('removes the place when it is pressed again', async () => {
      useSavedStore.setState({ saved: [ahmedabad] });
      renderDetails();
      await screen.findByText('Climate Insight');

      fireEvent.press(
        screen.getByRole('button', { name: 'Remove from saved' })
      );

      expect(useSavedStore.getState().saved).toEqual([]);
      expect(
        screen.getByRole('button', { name: 'Save location' })
      ).not.toBeSelected();
    });

    it('works before the data has loaded', () => {
      mockedIndicators.mockReturnValue(new Promise(() => {}));
      renderDetails();

      fireEvent.press(screen.getByRole('button', { name: 'Save location' }));

      expect(useSavedStore.getState().saved).toEqual([ahmedabad]);
    });
  });

  describe('Share', () => {
    it('stays off until the numbers have loaded', () => {
      mockedIndicators.mockReturnValue(new Promise(() => {}));
      renderDetails();

      expect(screen.getByRole('button', { name: 'Share' })).toBeDisabled();
    });

    it('opens the share sheet with the insight and the data source', async () => {
      const share = jest
        .spyOn(Share, 'share')
        .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
      renderDetails();
      await screen.findByText('Climate Insight');

      fireEvent.press(screen.getByRole('button', { name: 'Share' }));

      await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
      const { message } = share.mock.calls[0][0] as { message: string };
      expect(message).toContain(ahmedabadIndicators.insight);
      expect(message).toContain('Data: NASA POWER (Reanalysis)');
      expect(message).toContain('Shared from ClimateLens.');
    });

    it('stays off when there is no insight to share', async () => {
      mockedIndicators.mockResolvedValue({
        ...ahmedabadIndicators,
        insight: null,
      });
      renderDetails();
      await screen.findByText('Climate Insight');

      expect(screen.getByRole('button', { name: 'Share' })).toBeDisabled();
    });
  });
});
