import { StatusBar } from 'react-native';

import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ApiError } from '../src/api/errorMapper';
import { useSelectedLocationStore } from '../src/features/locations/selectedLocationStore';
import type { Location } from '../src/features/locations/types';
import { getClimateWarming } from '../src/features/warming/warmingService';
import HomeScreen, {
  shortPlace,
  type HomeScreenProps,
} from '../src/screens/HomeScreen';
import { renderWithProviders } from '../src/test-utils/renderWithProviders';
import {
  bengaluruWarming,
  unavailableWarming,
  warmingWith,
} from '../src/test-utils/warmingFixtures';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

jest.mock('../src/features/warming/warmingService', () => ({
  getClimateWarming: jest.fn(),
}));

const mockedWarming = getClimateWarming as jest.MockedFunction<
  typeof getClimateWarming
>;

const bengaluru: Location = {
  id: 4,
  name: 'Bengaluru',
  level: 'city',
  countryCode: 'IN',
  admin1: 'Karnataka',
  lat: 12.97,
  lon: 77.59,
  region: 'South India',
  isPopular: true,
  representativeNote: null,
  coordinateSource: 'Seed data',
};

function renderHome({ focused = true } = {}) {
  const navigate = jest.fn();
  const listeners: Record<string, () => void> = {};
  const navigation = {
    navigate,
    isFocused: () => focused,
    addListener: jest.fn((event: string, callback: () => void) => {
      listeners[event] = callback;
      return () => delete listeners[event];
    }),
  } as unknown as HomeScreenProps['navigation'];
  renderWithProviders(
    <HomeScreen navigation={navigation} route={{} as never} />
  );
  return { navigate, listeners };
}

describe('HomeScreen', () => {
  beforeEach(() => {
    mockedWarming.mockReset();
    mockedWarming.mockResolvedValue(bengaluruWarming);
    useSelectedLocationStore.setState({ selected: bengaluru });
  });

  it('shows the brand and the headline', async () => {
    renderHome();

    expect(screen.getByText('ClimateLens AI')).toBeOnTheScreen();
    expect(screen.getByText('Understand your local climate')).toBeOnTheScreen();
    expect(
      screen.getByText('Explore climate data, trends and insights with AI.')
    ).toBeOnTheScreen();
    await screen.findByLabelText(/an increase of 0.9 °C/);
  });

  describe('before a location is chosen', () => {
    beforeEach(() => {
      useSelectedLocationStore.setState({ selected: null });
    });

    it('asks the user to choose one and calls no API', async () => {
      renderHome();

      expect(
        screen.getByText(
          'Pick a place to see how much warmer it is than in 1951–1980.'
        )
      ).toBeOnTheScreen();
      expect(mockedWarming).not.toHaveBeenCalled();
    });

    it('opens Explore from the card', async () => {
      const { navigate } = renderHome();

      fireEvent.press(
        screen.getByRole('button', { name: 'Choose a location' })
      );

      expect(navigate).toHaveBeenCalledWith('Explore');
    });

    it('switches off the place shortcuts but keeps Ask Climate AI', async () => {
      const { navigate } = renderHome();

      for (const name of [
        'Location Details',
        'Historical Climate',
        'Compare Locations',
      ]) {
        expect(screen.getByRole('button', { name })).toBeDisabled();
      }
      fireEvent.press(screen.getByRole('button', { name: 'Ask Climate AI' }));
      expect(navigate).toHaveBeenCalledWith('AskAi');
    });
  });

  it('asks the API for the selected location', async () => {
    renderHome();

    await screen.findByLabelText(/an increase of 0.9 °C/);

    expect(mockedWarming).toHaveBeenCalledWith(4, expect.anything());
  });

  it('shows the place on the card and opens Explore from it', async () => {
    const { navigate } = renderHome();
    await screen.findByLabelText(/an increase of 0.9 °C/);

    fireEvent.press(
      screen.getByRole('button', {
        name: 'Your location: Bengaluru, Karnataka',
      })
    );

    expect(
      screen.getByText('Your Location: Bengaluru, Karnataka')
    ).toBeOnTheScreen();
    expect(navigate).toHaveBeenCalledWith('Explore');
  });

  it('shows a loading state before data arrives', async () => {
    mockedWarming.mockReturnValue(new Promise(() => {}));
    renderHome();

    expect(screen.getByTestId('warming-loading')).toBeOnTheScreen();
  });

  it('shows both temperatures, the periods and the rise', async () => {
    renderHome();

    expect(
      await screen.findByLabelText(
        'Average temperature about 23.5 °C in 1951–1980 and 24.4 °C in 2011–2025: an increase of 0.9 °C.'
      )
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('+0.9 °C. Increase in average temperature')
    ).toBeOnTheScreen();
    expect(screen.getByText('1951–1980')).toBeOnTheScreen();
    expect(screen.getByText('2011–2025')).toBeOnTheScreen();
    expect(
      screen.getByText('Increase in average temperature')
    ).toBeOnTheScreen();
  });

  it('describes a cooling as a decrease', async () => {
    mockedWarming.mockResolvedValue(
      warmingWith({
        change: -0.42,
        recent: { ...bengaluruWarming.recent!, value: 18 },
      })
    );
    renderHome();

    expect(
      await screen.findByLabelText('−0.4 °C. Decrease in average temperature')
    ).toBeOnTheScreen();
  });

  it('shows only the rise when there is no recent temperature', async () => {
    mockedWarming.mockResolvedValue(
      warmingWith({
        recent: { ...bengaluruWarming.recent!, value: null },
        baseline: { ...bengaluruWarming.baseline!, value: null },
      })
    );
    renderHome();

    expect(
      await screen.findByText('2011–2025 compared with 1951–1980')
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('+0.9 °C. Increase in average temperature')
    ).toBeOnTheScreen();
  });

  it('explains when the place has no long-term records', async () => {
    mockedWarming.mockResolvedValue(unavailableWarming);
    renderHome();

    expect(
      await screen.findByText(
        'Long-term records for this place are not loaded yet.'
      )
    ).toBeOnTheScreen();
    expect(
      screen.queryByRole('button', { name: 'About these numbers' })
    ).toBeNull();
  });

  it('shows the error message and retries on press', async () => {
    mockedWarming.mockRejectedValueOnce(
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

    expect(
      await screen.findByLabelText(/an increase of 0.9 °C/)
    ).toBeOnTheScreen();
    expect(mockedWarming).toHaveBeenCalledTimes(2);
  });

  it('opens the sources and method from ⓘ and closes them', async () => {
    renderHome();

    fireEvent.press(
      await screen.findByRole('button', { name: 'About these numbers' })
    );

    expect(screen.getByText('Change: NASA GISS/GISTEMP')).toBeOnTheScreen();
    expect(screen.getByText('Temperature: NASA POWER')).toBeOnTheScreen();
    expect(
      screen.getByText(/The 1951–1980 temperature is an estimate/)
    ).toBeOnTheScreen();
    expect(
      screen.getByText(
        '30 complete years in 1951–1980 and 15 in 2011–2025, from land weather stations within 250 km.'
      )
    ).toBeOnTheScreen();
    expect(
      screen.getByText(/Paris Agreement’s 1.5 °C and 2 °C limits/)
    ).toBeOnTheScreen();

    fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() =>
      expect(screen.queryByText('Change: NASA GISS/GISTEMP')).toBeNull()
    );
  });

  describe('shortcuts', () => {
    // Waits for the card too, so the query settles inside the test.
    async function renderReady() {
      const rendered = renderHome();
      await screen.findByLabelText(/an increase of 0.9 °C/);
      return rendered;
    }

    it('opens Location Details for the selected place', async () => {
      const { navigate } = await renderReady();

      fireEvent.press(
        await screen.findByRole('button', { name: 'Location Details' })
      );

      expect(navigate).toHaveBeenCalledWith('LocationDetails', {
        location: bengaluru,
      });
    });

    it('opens History on the History tab', async () => {
      const { navigate } = await renderReady();

      fireEvent.press(
        await screen.findByRole('button', { name: 'Historical Climate' })
      );

      expect(navigate).toHaveBeenCalledWith('LocationDetails', {
        location: bengaluru,
        initialTab: 'history',
      });
    });

    it('opens Compare, starting from the selected place', async () => {
      const { navigate } = await renderReady();

      fireEvent.press(
        await screen.findByRole('button', { name: 'Compare Locations' })
      );

      expect(navigate).toHaveBeenCalledWith('Compare', { first: bengaluru });
    });

    it('opens Ask AI', async () => {
      const { navigate } = await renderReady();

      fireEvent.press(
        await screen.findByRole('button', { name: 'Ask Climate AI' })
      );

      expect(navigate).toHaveBeenCalledWith('AskAi');
    });
  });

  describe('status bar', () => {
    let setBarStyle: jest.SpyInstance;

    beforeEach(() => {
      setBarStyle = jest
        .spyOn(StatusBar, 'setBarStyle')
        .mockImplementation(() => undefined);
    });

    afterEach(() => {
      setBarStyle.mockRestore();
    });

    it('is light over the photo and dark again when Home loses focus', async () => {
      const { listeners } = renderHome();
      await screen.findByLabelText(/an increase of 0.9 °C/);

      expect(setBarStyle).toHaveBeenLastCalledWith('light-content', true);
      listeners.blur();
      expect(setBarStyle).toHaveBeenLastCalledWith('dark-content', true);
      listeners.focus();
      expect(setBarStyle).toHaveBeenLastCalledWith('light-content', true);
    });

    it('is left alone while Home is not focused', async () => {
      renderHome({ focused: false });
      await screen.findByLabelText(/an increase of 0.9 °C/);

      expect(setBarStyle).not.toHaveBeenCalled();
    });
  });
});

describe('shortPlace', () => {
  it('uses the state, or the country when the place is its own state', () => {
    expect(shortPlace(bengaluru)).toBe('Bengaluru, Karnataka');
    expect(
      shortPlace({ ...bengaluru, name: 'Gujarat', admin1: 'Gujarat' })
    ).toBe('Gujarat, IN');
    expect(
      shortPlace({
        ...bengaluru,
        name: 'London',
        admin1: null,
        countryCode: 'GB',
      })
    ).toBe('London, GB');
  });
});
