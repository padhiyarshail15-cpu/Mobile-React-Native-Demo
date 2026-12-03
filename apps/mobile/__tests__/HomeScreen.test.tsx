import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ApiError } from '../src/api/errorMapper';
import { FEATURES } from '../src/config/features';
import { getClimateSummary } from '../src/features/climate/climateService';
import { useSavedStore } from '../src/features/locations/savedStore';
import { useSelectedLocationStore } from '../src/features/locations/selectedLocationStore';
import type { Location } from '../src/features/locations/types';
import HomeScreen, { type HomeScreenProps } from '../src/screens/HomeScreen';
import {
  ahmedabadSummary,
  withUnavailable,
} from '../src/test-utils/climateFixtures';
import { renderWithProviders } from '../src/test-utils/renderWithProviders';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

jest.mock('../src/features/climate/climateService', () => ({
  getClimateSummary: jest.fn(),
}));

const mockedSummary = getClimateSummary as jest.MockedFunction<
  typeof getClimateSummary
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

function renderHome() {
  const navigate = jest.fn();
  const navigation = { navigate } as unknown as HomeScreenProps['navigation'];
  renderWithProviders(
    <HomeScreen navigation={navigation} route={{} as never} />
  );
  return { navigate };
}

describe('HomeScreen', () => {
  beforeEach(() => {
    mockedSummary.mockReset();
    mockedSummary.mockResolvedValue(ahmedabadSummary);
    useSelectedLocationStore.setState({ selected: ahmedabad });
    useSavedStore.setState({ saved: [] });
  });

  describe('before a location is chosen', () => {
    beforeEach(() => {
      useSelectedLocationStore.setState({ selected: null });
    });

    it('asks the user to choose one and calls no API', () => {
      renderHome();

      expect(screen.getByText('Choose a location')).toBeOnTheScreen();
      expect(screen.getByText('No location selected')).toBeOnTheScreen();
      expect(mockedSummary).not.toHaveBeenCalled();
    });

    it('opens Explore from the empty state', () => {
      const { navigate } = renderHome();

      fireEvent.press(
        screen.getByRole('button', { name: 'Explore locations' })
      );

      expect(navigate).toHaveBeenCalledWith('Explore');
    });
  });

  it('asks the API for the selected location', async () => {
    renderHome();

    await screen.findByText('Climate Insight');

    expect(mockedSummary).toHaveBeenCalledWith(1, expect.anything());
  });

  it('shows the loading state before data arrives', () => {
    mockedSummary.mockReturnValue(new Promise(() => {}));
    renderHome();

    expect(screen.getByTestId('loading-state')).toBeOnTheScreen();
  });

  it('shows the real temperature, anomaly and baseline comparison', async () => {
    renderHome();

    expect(await screen.findByText('29.4 °C')).toBeOnTheScreen();
    expect(
      screen.getByText('Mean temperature · Jan–Oct 2026')
    ).toBeOnTheScreen();
    expect(
      screen.getByText('Anomaly +0.8 °C vs 1991–2020 baseline')
    ).toBeOnTheScreen();
    expect(
      screen.getByText('Same months of 1991–2020 averaged 28.6 °C')
    ).toBeOnTheScreen();
  });

  it('has no sample data banner', async () => {
    renderHome();

    await screen.findByText('29.4 °C');

    expect(screen.queryByText('SAMPLE DATA')).toBeNull();
  });

  it('shows humidity, rain and solar with their own periods', async () => {
    renderHome();

    expect(await screen.findByText('50%')).toBeOnTheScreen();
    expect(screen.getByText('644 mm')).toBeOnTheScreen();
    expect(screen.getByText('5.8 kWh/m²/day')).toBeOnTheScreen();
    // Solar ends in July, while the weather variables end in October.
    expect(screen.getByText('Jan–Jul 2026')).toBeOnTheScreen();
    expect(screen.getAllByText('Jan–Oct 2026').length).toBeGreaterThan(0);
  });

  it('shows the insight text written by the server', async () => {
    renderHome();

    expect(
      await screen.findByText(ahmedabadSummary.insight as string)
    ).toBeOnTheScreen();
  });

  it('labels each source and its resolution', async () => {
    renderHome();

    expect(
      await screen.findByText(
        'Source: NASA POWER (Reanalysis) · 0.5° latitude × 0.625° longitude grid cell · Baseline 1991–2020'
      )
    ).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Solar: NASA POWER (Satellite-derived) · 1° × 1° grid cell'
      )
    ).toBeOnTheScreen();
  });

  it('shows the error message and retries on press', async () => {
    mockedSummary.mockRejectedValueOnce(
      new ApiError(
        'server_waking',
        'The server is waking up. Try again in a moment.',
        503
      )
    );
    renderHome();

    expect(
      await screen.findByText('The server is waking up. Try again in a moment.')
    ).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('29.4 °C')).toBeOnTheScreen();
    expect(mockedSummary).toHaveBeenCalledTimes(2);
  });

  it('shows unavailable copy instead of a zero when a variable has no data', async () => {
    mockedSummary.mockResolvedValue(
      withUnavailable(
        withUnavailable(ahmedabadSummary, 'temperature'),
        'humidity'
      )
    );
    renderHome();

    expect(
      await screen.findByText('Temperature not available')
    ).toBeOnTheScreen();
    expect(
      screen.getByText('No data is stored for this place yet.')
    ).toBeOnTheScreen();
    expect(screen.getByText('Unavailable')).toBeOnTheScreen();
  });

  it('opens Ask AI from quick actions', async () => {
    const { navigate } = renderHome();

    fireEvent.press(await screen.findByRole('button', { name: 'Ask AI' }));

    expect(navigate).toHaveBeenCalledWith('AskAi');
  });

  it('opens Location details for the selected place', async () => {
    const { navigate } = renderHome();

    fireEvent.press(
      await screen.findByRole('button', { name: 'Location details' })
    );

    expect(navigate).toHaveBeenCalledWith('LocationDetails', {
      location: ahmedabad,
    });
  });

  it('opens History on the History tab from quick actions', async () => {
    const { navigate } = renderHome();

    fireEvent.press(await screen.findByRole('button', { name: 'History' }));

    expect(navigate).toHaveBeenCalledWith('LocationDetails', {
      location: ahmedabad,
      initialTab: 'history',
    });
  });

  it('opens Compare, starting from the selected place', async () => {
    const { navigate } = renderHome();

    fireEvent.press(await screen.findByRole('button', { name: 'Compare' }));

    expect(navigate).toHaveBeenCalledWith('Compare', { first: ahmedabad });
  });

  describe('the Climate Map entry', () => {
    afterEach(() => {
      FEATURES.map = false;
    });

    it('is not offered while the map is switched off', async () => {
      renderHome();
      await screen.findByRole('button', { name: 'Compare' });

      expect(screen.queryByRole('button', { name: 'Map' })).toBeNull();
    });

    it('opens the climate map from quick actions when it is switched on', async () => {
      FEATURES.map = true;
      const { navigate } = renderHome();

      fireEvent.press(await screen.findByRole('button', { name: 'Map' }));

      expect(navigate).toHaveBeenCalledWith('ClimateMap');
    });
  });

  describe('saved places', () => {
    const mumbai: Location = { ...ahmedabad, id: 2, name: 'Mumbai' };

    it('shows nothing when no place is saved', async () => {
      renderHome();
      await screen.findByText('Climate Insight');

      expect(screen.queryByText('Saved places')).toBeNull();
    });

    it('lists the saved places and marks the selected one', async () => {
      useSavedStore.setState({ saved: [mumbai, ahmedabad] });
      renderHome();
      await screen.findByText('Climate Insight');

      expect(screen.getByText('Saved places')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Ahmedabad' })).toBeSelected();
      expect(screen.getByRole('button', { name: 'Mumbai' })).not.toBeSelected();
    });

    it('selects a saved place and loads its climate', async () => {
      useSavedStore.setState({ saved: [mumbai] });
      renderHome();
      await screen.findByText('Climate Insight');

      fireEvent.press(screen.getByRole('button', { name: 'Mumbai' }));

      expect(useSelectedLocationStore.getState().selected).toEqual(mumbai);
      await waitFor(() =>
        expect(mockedSummary).toHaveBeenCalledWith(2, expect.anything())
      );
    });

    it('is shown even before a place is chosen', () => {
      useSelectedLocationStore.setState({ selected: null });
      useSavedStore.setState({ saved: [mumbai] });
      renderHome();

      expect(screen.getByRole('button', { name: 'Mumbai' })).toBeOnTheScreen();
      expect(screen.getByText('Choose a location')).toBeOnTheScreen();
    });
  });

  it('disables the quick action that is not built yet', async () => {
    renderHome();

    await screen.findByText('29.4 °C');

    // Learn arrives in Week 7. Every other quick action works.
    expect(screen.getByRole('button', { name: 'Learn' })).toBeDisabled();
    ['Location details', 'History', 'Compare', 'Ask AI'].forEach(name => {
      expect(screen.getByRole('button', { name })).toBeEnabled();
    });
  });

  describe('selected location header', () => {
    const gujarat: Location = {
      ...ahmedabad,
      id: 19,
      name: 'Gujarat',
      level: 'state',
      representativeNote:
        'Representative point: state capital (Gandhinagar). Not a state-wide average.',
    };

    it('shows the selected place and its type', async () => {
      renderHome();

      expect(
        await screen.findByText('Ahmedabad, Gujarat, IN')
      ).toBeOnTheScreen();
      expect(screen.getByText('City')).toBeOnTheScreen();
    });

    it('discloses the representative point for a state', async () => {
      useSelectedLocationStore.setState({ selected: gujarat });
      renderHome();

      expect(
        await screen.findByText(
          'State · Representative point: state capital (Gandhinagar). Not a state-wide average.'
        )
      ).toBeOnTheScreen();
      expect(mockedSummary).toHaveBeenCalledWith(19, expect.anything());
    });

    it('opens Explore from the Change button', async () => {
      const { navigate } = renderHome();
      await screen.findByText('29.4 °C');

      fireEvent.press(screen.getByRole('button', { name: 'Change' }));

      expect(navigate).toHaveBeenCalledWith('Explore');
    });
  });
});
