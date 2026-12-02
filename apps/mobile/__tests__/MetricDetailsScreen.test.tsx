import { Linking } from 'react-native';

import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ApiError } from '../src/api/errorMapper';
import {
  getClimateIndicators,
  getClimateTimeseries,
} from '../src/features/climate/climateService';
import type { Location } from '../src/features/locations/types';
import MetricDetailsScreen, {
  type MetricDetailsScreenProps,
} from '../src/screens/MetricDetailsScreen';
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

function renderMetricDetails() {
  const navigate = jest.fn();
  const route = {
    key: 'MetricDetails',
    name: 'MetricDetails',
    params: { location: ahmedabad },
  } as MetricDetailsScreenProps['route'];
  renderWithProviders(
    <MetricDetailsScreen
      route={route}
      navigation={
        { navigate } as unknown as MetricDetailsScreenProps['navigation']
      }
    />
  );
  return { navigate };
}

describe('MetricDetailsScreen', () => {
  beforeEach(() => {
    mockedIndicators.mockReset();
    mockedIndicators.mockResolvedValue(ahmedabadIndicators);
    mockedTimeseries.mockReset();
    mockedTimeseries.mockResolvedValue(ahmedabadTemperatureSeries);
  });

  it('shows the loading state, then the place', async () => {
    mockedIndicators.mockReturnValue(new Promise(() => {}));
    renderMetricDetails();

    expect(screen.getByText('Ahmedabad')).toBeOnTheScreen();
    expect(screen.getByTestId('loading-state')).toBeOnTheScreen();
  });

  it('opens the first card with the last complete year, the range and a sentence', async () => {
    renderMetricDetails();

    expect(await screen.findByText('Annual average · 2025')).toBeOnTheScreen();
    expect(screen.getByText('26.7 °C')).toBeOnTheScreen();
    expect(screen.getByText('−0.9 °C')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Temperature in 2025 averaged 26.7 °C, 0.9 °C below the 1991–2020 average.'
      )
    ).toBeOnTheScreen();
    expect(
      screen.getByText('Air temperature at 2 m above the ground, in °C.')
    ).toBeOnTheScreen();

    // Min, max and range come from the yearly series, with the year each happened.
    expect(await screen.findByText('27.9 °C · 2019')).toBeOnTheScreen();
    expect(screen.getByText('28.4 °C · 2023')).toBeOnTheScreen();
    expect(screen.getByText('0.5 °C')).toBeOnTheScreen();
  });

  it('asks for the yearly series of the open card only', async () => {
    renderMetricDetails();
    await screen.findByText('27.9 °C · 2019');

    expect(mockedTimeseries).toHaveBeenCalledTimes(1);
    expect(mockedTimeseries).toHaveBeenCalledWith(
      {
        locationId: 1,
        variable: 'temperature',
        granularity: 'year',
        from: 1981,
        to: new Date().getUTCFullYear(),
      },
      expect.anything()
    );
  });

  it('opens another card on press, and collapses one', async () => {
    renderMetricDetails();
    await screen.findByText('Annual average · 2025');
    expect(screen.queryByText('Annual total · 2025')).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Rain' }));

    expect(await screen.findByText('Annual total · 2025')).toBeOnTheScreen();
    expect(screen.getByText('1096 mm')).toBeOnTheScreen();
    expect(screen.getByText('+366 mm')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Rain', expanded: true })
    ).toBeOnTheScreen();
    await waitFor(() =>
      expect(mockedTimeseries).toHaveBeenCalledWith(
        expect.objectContaining({ variable: 'precipitation' }),
        expect.anything()
      )
    );

    fireEvent.press(screen.getByRole('button', { name: 'Rain' }));

    expect(screen.queryByText('Annual total · 2025')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Rain', expanded: false })
    ).toBeOnTheScreen();
  });

  it('explains a variable that has no data instead of a card to open', async () => {
    mockedIndicators.mockResolvedValue(
      withUnavailable(ahmedabadIndicators, 'solar')
    );
    renderMetricDetails();

    expect(
      await screen.findByText('No data is stored for this place yet.')
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Solar' })).toBeNull();
  });

  it('says so when the yearly range cannot be loaded', async () => {
    mockedTimeseries.mockRejectedValue(new Error('network down'));
    renderMetricDetails();

    expect(
      await screen.findByText('The yearly range could not be loaded.')
    ).toBeOnTheScreen();
    expect(screen.getByText('26.7 °C')).toBeOnTheScreen();
  });

  it('shows the data source, the last update, and opens the documentation', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    renderMetricDetails();

    expect(await screen.findByText('Data source')).toBeOnTheScreen();
    expect(screen.getByText('NASA POWER')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Temperature, Rain, Humidity, Wind, Solar · Reanalysis, Satellite-derived'
      )
    ).toBeOnTheScreen();
    expect(screen.getByText('Last updated')).toBeOnTheScreen();
    expect(screen.getByText('26 Nov 2026')).toBeOnTheScreen();

    fireEvent.press(
      screen.getByRole('button', { name: 'Open source documentation' })
    );

    expect(openURL).toHaveBeenCalledWith(
      'https://power.larc.nasa.gov/docs/services/api/temporal/monthly/'
    );
  });

  it('shows Data not available when no variable has data, and leads to Explore', async () => {
    let none = ahmedabadIndicators;
    (
      ['temperature', 'precipitation', 'humidity', 'wind', 'solar'] as const
    ).forEach(name => {
      none = withUnavailable(none, name);
    });
    mockedIndicators.mockResolvedValue(none);
    const { navigate } = renderMetricDetails();

    expect(await screen.findByText('Data not available')).toBeOnTheScreen();
    expect(
      screen.getByText('No climate data is stored for this place yet.')
    ).toBeOnTheScreen();
    expect(screen.queryByText('Data source')).toBeNull();

    fireEvent.press(
      screen.getByRole('button', { name: 'Choose another location' })
    );

    expect(navigate).toHaveBeenCalledWith('MainTabs', { screen: 'Explore' });
  });

  it('shows the error message and retries on press', async () => {
    mockedIndicators.mockRejectedValueOnce(
      new ApiError('not_found', 'Location not found', 404, 'LOCATION_NOT_FOUND')
    );
    renderMetricDetails();

    expect(await screen.findByText('Location not found')).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('Annual average · 2025')).toBeOnTheScreen();
  });
});
