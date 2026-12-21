import { Linking, Share } from 'react-native';

import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ApiError } from '../src/api/errorMapper';
import {
  getClimateHistory,
  getClimateIndicators,
} from '../src/features/climate/climateService';
import { CLIMATE_VARIABLES } from '../src/features/climate/types';
import { useSavedStore } from '../src/features/locations/savedStore';
import type { Location } from '../src/features/locations/types';
import { getClimateWarming } from '../src/features/warming/warmingService';
import type { LocationDetailsTab } from '../src/navigation/types';
import LocationDetailsScreen, {
  type LocationDetailsScreenProps,
} from '../src/screens/LocationDetailsScreen';
import {
  ahmedabadIndicators,
  withUnavailable,
} from '../src/test-utils/climateFixtures';
import {
  ahmedabadHistory,
  withoutHistory,
} from '../src/test-utils/historyFixtures';
import { renderWithProviders } from '../src/test-utils/renderWithProviders';
import { bengaluruWarming } from '../src/test-utils/warmingFixtures';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

jest.mock('../src/features/climate/climateService', () => ({
  getClimateIndicators: jest.fn(),
  getClimateHistory: jest.fn(),
}));

jest.mock('../src/features/warming/warmingService', () => ({
  getClimateWarming: jest.fn(),
}));

const mockedWarming = getClimateWarming as jest.MockedFunction<
  typeof getClimateWarming
>;
const mockedIndicators = getClimateIndicators as jest.MockedFunction<
  typeof getClimateIndicators
>;
const mockedHistory = getClimateHistory as jest.MockedFunction<
  typeof getClimateHistory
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
    mockedHistory.mockReset();
    mockedHistory.mockResolvedValue(ahmedabadHistory);
    mockedWarming.mockReset();
    mockedWarming.mockResolvedValue(bengaluruWarming);
    useSavedStore.setState({ saved: [] });
  });

  it('asks the API for the location in the route', async () => {
    renderDetails({ ...ahmedabad, id: 7 });

    await screen.findByRole('button', { name: 'History' });

    expect(mockedIndicators).toHaveBeenCalledWith(7, expect.anything());
  });

  it('shows the place name straight away, before the data arrives', () => {
    mockedIndicators.mockReturnValue(new Promise(() => {}));
    renderDetails();

    expect(screen.getByText('Ahmedabad')).toBeOnTheScreen();
    expect(screen.getByText('City')).toBeOnTheScreen();
  });

  it('opens on the tab it was asked to, such as Overview', async () => {
    renderDetails(ahmedabad, jest.fn(), 'overview');

    expect(await screen.findByText('Climate Insight')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Overview', selected: true })
    ).toBeOnTheScreen();
  });

  it('opens on History when no tab is given', async () => {
    renderDetails();

    expect(
      await screen.findByRole('button', { name: 'History', selected: true })
    ).toBeOnTheScreen();
    expect(screen.queryByText('Climate Insight')).toBeNull();
  });

  it('opens Compare from this place, starting with it as the first place', async () => {
    const navigate = jest.fn();
    renderDetails(ahmedabad, navigate);
    await screen.findByRole('button', { name: 'History' });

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

    expect(
      await screen.findByRole('button', { name: 'History' })
    ).toBeOnTheScreen();
  });

  describe('Overview tab', () => {
    async function openOverview() {
      renderDetails(ahmedabad, jest.fn(), 'overview');
      await screen.findByLabelText('Temperature change');
    }

    it('shows the temperature change, the insight and the tiles', async () => {
      await openOverview();

      expect(
        screen.getByText('+0.6 °C compared with the 1951–1980 average')
      ).toBeOnTheScreen();
      expect(
        screen.getByText(/the average temperature in 2016–2025 was/)
      ).toBeOnTheScreen();
      // Once in the insight and once in the tile.
      expect(screen.getAllByText('+94 mm')).toHaveLength(2);
      expect(screen.getAllByText('+5.0%')).toHaveLength(2);
      expect(screen.getByText('3.7 m/s')).toBeOnTheScreen();
      expect(screen.getByText('5.8 kWh/m²/day')).toBeOnTheScreen();
    });

    it('shows Unavailable for a variable with no data, not a zero', async () => {
      mockedIndicators.mockResolvedValue(
        withUnavailable(ahmedabadIndicators, 'wind')
      );
      await openOverview();

      expect(screen.getByText('Unavailable')).toBeOnTheScreen();
      expect(screen.queryByText('0 m/s')).toBeNull();
    });
  });

  describe('History tab', () => {
    async function openHistory() {
      renderDetails();
      await screen.findByText('Data sources');
    }

    it('shows a card per variable with its change and baseline', async () => {
      await openHistory();

      for (const name of [
        'Temperature, +0.6 °C vs 1951–1980',
        'Rain, +94 mm vs 1951–1980',
        'Humidity, +5.0% vs 1991–2020',
        'Wind, −0.12 m/s vs 1991–2020',
        'Solar, −0.21 kWh/m²/day vs 1991–2020',
      ]) {
        expect(screen.getByRole('button', { name })).toBeOnTheScreen();
      }
    });

    it('opens the first card with a sentence, the figures, temperatures and limitations', async () => {
      await openHistory();

      expect(
        screen.getByText(
          '2022–2024 was 0.6 °C warmer than the 1951–1980 average. The latest year, 2024, was 1.1 °C warmer.'
        )
      ).toBeOnTheScreen();
      expect(screen.getByText('2024 · +1.1 °C')).toBeOnTheScreen();
      expect(screen.getByText('2022 · +0.2 °C')).toBeOnTheScreen();
      expect(await screen.findByText('≈23.5 °C')).toBeOnTheScreen();
      expect(screen.getByText('24.4 °C')).toBeOnTheScreen();
      expect(screen.getByText('• Test limitation')).toBeOnTheScreen();
    });

    it('opens another card on press, and closes it', async () => {
      await openHistory();
      const name = 'Rain, +94 mm vs 1951–1980';
      expect(screen.queryByText('810 mm')).toBeNull();

      fireEvent.press(screen.getByRole('button', { name }));

      expect(screen.getByText('810 mm')).toBeOnTheScreen();
      expect(screen.getByText('904 mm')).toBeOnTheScreen();

      fireEvent.press(screen.getByRole('button', { name }));

      expect(screen.queryByText('810 mm')).toBeNull();
    });

    it('asks for the last ten full years', async () => {
      await openHistory();

      const currentYear = new Date().getUTCFullYear();
      expect(mockedHistory).toHaveBeenCalledWith(
        { locationId: 1, from: currentYear - 10, to: currentYear - 1 },
        expect.anything()
      );
    });

    it('asks for the chosen chip range when 5Y is pressed', async () => {
      await openHistory();
      fireEvent.press(screen.getByRole('button', { name: '5Y' }));

      const currentYear = new Date().getUTCFullYear();
      await waitFor(() =>
        expect(mockedHistory).toHaveBeenCalledWith(
          { locationId: 1, from: currentYear - 5, to: currentYear - 1 },
          expect.anything()
        )
      );
    });

    it('explains a variable that has no comparison instead of a card to open', async () => {
      mockedHistory.mockResolvedValue(
        withoutHistory(ahmedabadHistory, 'solar')
      );
      await openHistory();

      expect(
        screen.getByText(
          'There are not enough complete years in 1991–2020 here to compare against.'
        )
      ).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: /^Solar/ })).toBeNull();
    });

    it('shows the data sources, credits the rain data and opens a source', async () => {
      const openURL = jest
        .spyOn(Linking, 'openURL')
        .mockResolvedValue(undefined);
      await openHistory();

      expect(
        screen.getByText(
          'Humidity, Wind, Solar · Reanalysis, Satellite-derived'
        )
      ).toBeOnTheScreen();
      expect(
        screen.getByRole('link', { name: 'ODbL licence' })
      ).toBeOnTheScreen();

      fireEvent.press(
        screen.getByRole('button', { name: 'Open CRU TS website' })
      );

      expect(openURL).toHaveBeenCalledWith('https://example.org');
    });

    it('offers another place when nothing is stored', async () => {
      mockedHistory.mockResolvedValue(
        withoutHistory(ahmedabadHistory, ...CLIMATE_VARIABLES)
      );
      const navigate = jest.fn();
      renderDetails(ahmedabad, navigate);

      fireEvent.press(
        await screen.findByRole('button', { name: 'Choose another location' })
      );

      expect(navigate).toHaveBeenCalledWith('MainTabs', { screen: 'Explore' });
    });

    it('explains a bad custom range', async () => {
      await openHistory();
      fireEvent.press(screen.getByRole('button', { name: 'Custom' }));
      fireEvent.changeText(screen.getByLabelText('From year'), '2010');
      fireEvent.changeText(screen.getByLabelText('To year'), '2000');

      expect(
        screen.getByText('From must be on or before To.')
      ).toBeOnTheScreen();
    });

    it('shows the error when the history fails', async () => {
      mockedHistory.mockRejectedValue(
        new ApiError('network', 'Check your connection and try again.')
      );
      renderDetails();

      expect(
        await screen.findByText('Check your connection and try again.')
      ).toBeOnTheScreen();
    });
  });

  describe('Save (heart)', () => {
    it('saves the place and shows it as saved', async () => {
      renderDetails();
      await screen.findByRole('button', { name: 'History' });

      fireEvent.press(screen.getByRole('button', { name: 'Save location' }));

      expect(useSavedStore.getState().saved).toEqual([ahmedabad]);
      expect(
        screen.getByRole('button', { name: 'Remove from saved' })
      ).toBeSelected();
    });

    it('removes the place when it is pressed again', async () => {
      useSavedStore.setState({ saved: [ahmedabad] });
      renderDetails();
      await screen.findByRole('button', { name: 'History' });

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
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Share' })).toBeEnabled()
      );

      fireEvent.press(screen.getByRole('button', { name: 'Share' }));

      await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
      const { message } = share.mock.calls[0][0] as { message: string };
      expect(message).toContain('For Ahmedabad');
      expect(message).toContain('CRU TS (Observed)');
      expect(message).toContain('Shared from ClimateLens.');
    });

    it('stays off when there is nothing to share', async () => {
      mockedHistory.mockResolvedValue(
        withoutHistory(
          ahmedabadHistory,
          'temperature',
          'precipitation',
          'humidity'
        )
      );
      renderDetails();
      await screen.findByRole('button', { name: 'History' });
      await waitFor(() => expect(mockedHistory).toHaveBeenCalled());

      expect(screen.getByRole('button', { name: 'Share' })).toBeDisabled();
    });
  });
});
