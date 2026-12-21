import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ApiError } from '../src/api/errorMapper';
import { getClimateHistory } from '../src/features/climate/climateService';
import type { ClimateHistory } from '../src/features/climate/types';
import {
  getPopularLocations,
  searchLocations,
} from '../src/features/locations/locationsService';
import type { Location } from '../src/features/locations/types';
import { getClimateWarming } from '../src/features/warming/warmingService';
import CompareScreen, {
  type CompareScreenProps,
} from '../src/screens/CompareScreen';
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
  getClimateHistory: jest.fn(),
}));

jest.mock('../src/features/warming/warmingService', () => ({
  getClimateWarming: jest.fn(),
}));

jest.mock('../src/features/locations/locationsService', () => ({
  searchLocations: jest.fn(),
  getPopularLocations: jest.fn(),
  getNearestLocation: jest.fn(),
}));

const mockedHistory = getClimateHistory as jest.MockedFunction<
  typeof getClimateHistory
>;
const mockedWarming = getClimateWarming as jest.MockedFunction<
  typeof getClimateWarming
>;
const mockedPopular = getPopularLocations as jest.MockedFunction<
  typeof getPopularLocations
>;
const mockedSearch = searchLocations as jest.MockedFunction<
  typeof searchLocations
>;

const place = (overrides: Partial<Location>): Location => ({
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
  ...overrides,
});

const ahmedabad = place({});
const mumbai = place({ id: 2, name: 'Mumbai', admin1: 'Maharashtra' });
const gujarat = place({
  id: 19,
  name: 'Gujarat',
  level: 'state',
  isPopular: false,
});

function renderCompare(first?: Location) {
  const route = {
    key: 'Compare',
    name: 'Compare',
    params: first ? { first } : undefined,
  } as CompareScreenProps['route'];
  renderWithProviders(
    <CompareScreen
      route={route}
      navigation={{} as CompareScreenProps['navigation']}
    />
  );
}

// Opens the sheet for a slot and picks a place from the Popular list.
async function choose(slot: string, name: string, description: string) {
  fireEvent.press(screen.getByRole('button', { name: slot }));
  fireEvent.press(await screen.findByLabelText(`${name}, ${description}`));
}

const currentYear = new Date().getUTCFullYear();

// The Ahmedabad fixture for another place, with a different temperature change.
function historyOf(location: Location, change = 0.8): ClimateHistory {
  const { temperature } = ahmedabadHistory.variables;
  return {
    ...ahmedabadHistory,
    location,
    variables: {
      ...ahmedabadHistory.variables,
      temperature: {
        ...temperature,
        points: temperature.points.map(point => ({
          ...point,
          anomaly: change,
        })),
        summary: temperature.summary && {
          ...temperature.summary,
          meanAnomaly: change,
        },
      },
    },
  };
}

const TAKEAWAY =
  'In 2022–2024, Mumbai had a bigger increase in temperature than Ahmedabad: +0.8 °C against +0.6 °C, each compared with its own 1951–1980 average.';

describe('CompareScreen', () => {
  beforeEach(() => {
    mockedHistory.mockReset();
    mockedHistory.mockImplementation(async ({ locationId }) => {
      const other = [mumbai, gujarat].find(({ id }) => id === locationId);
      return other ? historyOf(other) : ahmedabadHistory;
    });
    mockedWarming.mockReset();
    mockedWarming.mockImplementation(async locationId => ({
      ...bengaluruWarming,
      location: { ...bengaluruWarming.location, id: locationId },
    }));
    mockedPopular.mockResolvedValue([ahmedabad, mumbai, gujarat]);
    mockedSearch.mockResolvedValue([]);
  });

  describe('choosing the places', () => {
    it('asks for two places when none is chosen, and sends nothing', () => {
      renderCompare();

      expect(
        screen.getByText(
          'Choose two places to compare how their climate has changed.'
        )
      ).toBeOnTheScreen();
      expect(screen.getAllByText('Choose a place')).toHaveLength(2);
      expect(mockedHistory).not.toHaveBeenCalled();
    });

    it('starts from the place it was opened for and asks for the second', () => {
      renderCompare(ahmedabad);

      expect(
        screen.getByRole('button', { name: 'First place: Ahmedabad' })
      ).toBeOnTheScreen();
      expect(
        screen.getByText('Choose a second place to compare with Ahmedabad.')
      ).toBeOnTheScreen();
      expect(mockedHistory).not.toHaveBeenCalled();
    });

    it('opens a picker for the slot that was pressed', async () => {
      renderCompare(ahmedabad);

      fireEvent.press(
        screen.getByRole('button', { name: 'Choose the second place' })
      );

      expect(await screen.findByText('Popular')).toBeOnTheScreen();
      expect(screen.getByText('Choose the second place')).toBeOnTheScreen();
    });

    it('leaves the first place out of the second picker, so a place is never compared with itself', async () => {
      renderCompare(ahmedabad);

      fireEvent.press(
        screen.getByRole('button', { name: 'Choose the second place' })
      );

      expect(await screen.findByText('Mumbai')).toBeOnTheScreen();
      expect(screen.queryByLabelText(/^Ahmedabad,/)).toBeNull();
    });

    it('fills the slot and closes the picker when a place is chosen', async () => {
      renderCompare(ahmedabad);

      await choose(
        'Choose the second place',
        'Mumbai',
        'City · Maharashtra · IN'
      );

      expect(
        screen.getByRole('button', { name: 'Second place: Mumbai' })
      ).toBeOnTheScreen();
      expect(screen.queryByText('Popular')).toBeNull();
    });

    it('lets the first place be changed too', async () => {
      renderCompare(ahmedabad);
      await choose(
        'Choose the second place',
        'Mumbai',
        'City · Maharashtra · IN'
      );
      await screen.findByText(TAKEAWAY);

      await choose('First place: Ahmedabad', 'Gujarat', 'State · IN');

      expect(
        screen.getByRole('button', { name: 'First place: Gujarat' })
      ).toBeOnTheScreen();
      await waitFor(() =>
        expect(mockedHistory).toHaveBeenLastCalledWith(
          expect.objectContaining({ locationId: 19 }),
          expect.anything()
        )
      );
    });
  });

  describe('the comparison', () => {
    async function compareAhmedabadWithMumbai() {
      renderCompare(ahmedabad);
      await choose(
        'Choose the second place',
        'Mumbai',
        'City · Maharashtra · IN'
      );
      await screen.findByText(TAKEAWAY);
    }

    it('asks for the last ten full years of both places', async () => {
      await compareAhmedabadWithMumbai();

      expect(mockedHistory).toHaveBeenCalledTimes(2);
      for (const locationId of [1, 2]) {
        expect(mockedHistory).toHaveBeenCalledWith(
          { locationId, from: currentYear - 10, to: currentYear - 1 },
          expect.anything()
        );
      }
    });

    it('shows a card per place against its own baseline, with the temperatures', async () => {
      await compareAhmedabadWithMumbai();

      expect(screen.getAllByText('vs 1951–1980')).toHaveLength(2);
      expect(screen.getAllByText('2024 · +1.1 °C')).toHaveLength(2);
      expect(await screen.findAllByText('≈23.5 °C')).toHaveLength(2);
    });

    it('explains the chart and names the source', async () => {
      await compareAhmedabadWithMumbai();

      expect(
        screen.getByText('2022–2024 compared with 1951–1980, in °C')
      ).toBeOnTheScreen();
      expect(
        screen.getByText(/^Line = each place's own 1951–1980 average\./)
      ).toBeOnTheScreen();
      expect(
        screen.getByText('Source: NASA GISS · Observed')
      ).toBeOnTheScreen();
    });

    it('shows nothing under "Good to know" when there is nothing to disclose', async () => {
      await compareAhmedabadWithMumbai();

      expect(screen.queryByText('Good to know')).toBeNull();
    });

    it('discloses what changes how to read it, such as a state', async () => {
      renderCompare(ahmedabad);
      await choose('Choose the second place', 'Gujarat', 'State · IN');

      expect(await screen.findByText('Good to know')).toBeOnTheScreen();
      expect(
        screen.getByText(
          '• Gujarat is shown by one representative point, not an average over the whole state.'
        )
      ).toBeOnTheScreen();
    });

    it('switches to another variable without asking again', async () => {
      await compareAhmedabadWithMumbai();

      fireEvent.press(screen.getByRole('button', { name: 'Humidity' }));

      expect(screen.getAllByText('vs 1991–2020')).toHaveLength(2);
      expect(mockedHistory).toHaveBeenCalledTimes(2);
    });

    it('credits the rain data', async () => {
      await compareAhmedabadWithMumbai();

      fireEvent.press(screen.getByRole('button', { name: 'Rain' }));

      expect(
        screen.getByRole('link', { name: 'ODbL licence' })
      ).toBeOnTheScreen();
    });

    it('asks again for another period', async () => {
      await compareAhmedabadWithMumbai();

      fireEvent.press(screen.getByRole('button', { name: '5Y' }));

      await waitFor(() =>
        expect(mockedHistory).toHaveBeenLastCalledWith(
          { locationId: 2, from: currentYear - 5, to: currentYear - 1 },
          expect.anything()
        )
      );
    });

    it('keeps the last answer on screen, marked as updating, while a new one loads', async () => {
      await compareAhmedabadWithMumbai();
      mockedHistory.mockReturnValue(new Promise(() => {}));

      fireEvent.press(screen.getByRole('button', { name: '5Y' }));

      expect(await screen.findByText('Updating…')).toBeOnTheScreen();
      expect(screen.getByText(TAKEAWAY)).toBeOnTheScreen();
    });

    it('shows a loading state before the first answer', async () => {
      mockedHistory.mockReturnValue(new Promise(() => {}));
      renderCompare(ahmedabad);

      await choose(
        'Choose the second place',
        'Mumbai',
        'City · Maharashtra · IN'
      );

      expect(await screen.findByText('Comparing…')).toBeOnTheScreen();
    });
  });

  describe('when the comparison cannot be made', () => {
    async function pickMumbai() {
      renderCompare(ahmedabad);
      await choose(
        'Choose the second place',
        'Mumbai',
        'City · Maharashtra · IN'
      );
    }

    it('names the place that has nothing to compare, and why', async () => {
      mockedHistory.mockImplementation(async ({ locationId }) =>
        locationId === 2
          ? withoutHistory(historyOf(mumbai), 'temperature')
          : ahmedabadHistory
      );
      await pickMumbai();

      expect(
        await screen.findByText('Nothing to compare here')
      ).toBeOnTheScreen();
      expect(
        screen.getByText(
          'Mumbai: There are not enough complete years in 1951–1980 here to compare against.'
        )
      ).toBeOnTheScreen();
      expect(screen.queryByText('Key takeaway')).toBeNull();
    });

    it('shows an error with a retry that asks again', async () => {
      mockedHistory.mockRejectedValueOnce(
        new ApiError('network', 'Check your connection and try again.')
      );
      await pickMumbai();

      expect(
        await screen.findByText('Check your connection and try again.')
      ).toBeOnTheScreen();
      fireEvent.press(screen.getByRole('button', { name: 'Retry' }));

      expect(await screen.findByText(TAKEAWAY)).toBeOnTheScreen();
    });
  });
});
