import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ApiError } from '../src/api/errorMapper';
import { postCompare } from '../src/features/comparison/comparisonService';
import {
  getPopularLocations,
  searchLocations,
} from '../src/features/locations/locationsService';
import type { Location } from '../src/features/locations/types';
import CompareScreen, {
  type CompareScreenProps,
} from '../src/screens/CompareScreen';
import {
  ahmedabadVsGujarat,
  ahmedabadVsMumbai,
} from '../src/test-utils/comparisonFixtures';
import { renderWithProviders } from '../src/test-utils/renderWithProviders';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

jest.mock('../src/features/comparison/comparisonService', () => ({
  postCompare: jest.fn(),
}));

jest.mock('../src/features/locations/locationsService', () => ({
  searchLocations: jest.fn(),
  getPopularLocations: jest.fn(),
  getNearestLocation: jest.fn(),
}));

const mockedCompare = postCompare as jest.MockedFunction<typeof postCompare>;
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

describe('CompareScreen', () => {
  beforeEach(() => {
    mockedCompare.mockReset();
    mockedCompare.mockResolvedValue(ahmedabadVsMumbai);
    mockedPopular.mockResolvedValue([ahmedabad, mumbai, gujarat]);
    mockedSearch.mockResolvedValue([]);
  });

  describe('choosing the places', () => {
    it('asks for two places when none is chosen, and sends nothing', () => {
      renderCompare();

      expect(
        screen.getByText('Choose two places to compare their climate.')
      ).toBeOnTheScreen();
      expect(screen.getAllByText('Choose a place')).toHaveLength(2);
      expect(mockedCompare).not.toHaveBeenCalled();
    });

    it('starts from the place it was opened for and asks for the second', () => {
      renderCompare(ahmedabad);

      expect(
        screen.getByRole('button', { name: 'First place: Ahmedabad' })
      ).toBeOnTheScreen();
      expect(
        screen.getByText('Choose a second place to compare with Ahmedabad.')
      ).toBeOnTheScreen();
      expect(mockedCompare).not.toHaveBeenCalled();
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
      await screen.findByText(ahmedabadVsMumbai.takeaway);

      await choose('First place: Ahmedabad', 'Gujarat', 'State · IN');

      expect(
        screen.getByRole('button', { name: 'First place: Gujarat' })
      ).toBeOnTheScreen();
      await waitFor(() =>
        expect(mockedCompare).toHaveBeenLastCalledWith(
          expect.objectContaining({ locationIds: [19, 2] }),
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
      await screen.findByText(ahmedabadVsMumbai.takeaway);
    }

    it('asks for the last ten years of temperature once both places are chosen', async () => {
      await compareAhmedabadWithMumbai();

      expect(mockedCompare).toHaveBeenCalledTimes(1);
      expect(mockedCompare).toHaveBeenCalledWith(
        {
          locationIds: [1, 2],
          variable: 'temperature',
          from: currentYear - 9,
          to: currentYear,
        },
        expect.anything()
      );
    });

    it('shows the takeaway the server wrote', async () => {
      await compareAhmedabadWithMumbai();

      expect(screen.getByText('Key takeaway')).toBeOnTheScreen();
      expect(screen.getByText(ahmedabadVsMumbai.takeaway)).toBeOnTheScreen();
    });

    it("shows a card per place for the latest year both have, against each place's own baseline", async () => {
      await compareAhmedabadWithMumbai();

      expect(screen.getAllByText('Year 2025')).toHaveLength(2);
      expect(screen.getByText('26.7 °C')).toBeOnTheScreen();
      expect(screen.getByText('26.6 °C')).toBeOnTheScreen();
      expect(screen.getByText('−0.9 °C vs 1991–2020')).toBeOnTheScreen();
      expect(screen.getByText('0.0 °C vs 1991–2020')).toBeOnTheScreen();
    });

    it('labels the chart with its unit, explains the gap, and names the source and grid', async () => {
      await compareAhmedabadWithMumbai();

      expect(screen.getByText('Yearly average (°C)')).toBeOnTheScreen();
      expect(
        screen.getByText(
          'A gap means that year has no complete value yet; the current year is still in progress.'
        )
      ).toBeOnTheScreen();
      expect(
        screen.getByText(
          'Source: NASA POWER · Reanalysis · data Jan 2023 – Oct 2026'
        )
      ).toBeOnTheScreen();
      expect(
        screen.getByText(
          'Each value is an average over a 0.5° latitude × 0.625° longitude grid cell.'
        )
      ).toBeOnTheScreen();
    });

    it('shows nothing under "Good to know" when there is nothing to disclose', async () => {
      await compareAhmedabadWithMumbai();

      expect(screen.queryByText('Good to know')).toBeNull();
    });

    it('discloses what changes how to read it, such as one shared grid cell', async () => {
      mockedCompare.mockResolvedValue(ahmedabadVsGujarat);
      renderCompare(ahmedabad);
      await choose('Choose the second place', 'Gujarat', 'State · IN');

      expect(await screen.findByText('Good to know')).toBeOnTheScreen();
      ahmedabadVsGujarat.differences.forEach(difference => {
        expect(screen.getByText(`• ${difference}`)).toBeOnTheScreen();
      });
    });

    it('asks again for another variable', async () => {
      await compareAhmedabadWithMumbai();

      fireEvent.press(screen.getByRole('button', { name: 'Rain' }));

      await waitFor(() =>
        expect(mockedCompare).toHaveBeenLastCalledWith(
          {
            locationIds: [1, 2],
            variable: 'precipitation',
            from: currentYear - 9,
            to: currentYear,
          },
          expect.anything()
        )
      );
    });

    it('asks again for another period', async () => {
      await compareAhmedabadWithMumbai();

      fireEvent.press(screen.getByRole('button', { name: '5Y' }));
      await waitFor(() =>
        expect(mockedCompare).toHaveBeenLastCalledWith(
          expect.objectContaining({ from: currentYear - 4, to: currentYear }),
          expect.anything()
        )
      );

      fireEvent.press(screen.getByRole('button', { name: 'All' }));
      await waitFor(() =>
        expect(mockedCompare).toHaveBeenLastCalledWith(
          expect.objectContaining({ from: 1981, to: currentYear }),
          expect.anything()
        )
      );
    });

    it('keeps the last answer on screen, marked as updating, while a new one loads', async () => {
      await compareAhmedabadWithMumbai();
      mockedCompare.mockReturnValue(new Promise(() => {}));

      fireEvent.press(screen.getByRole('button', { name: 'Humidity' }));

      expect(await screen.findByText('Updating…')).toBeOnTheScreen();
      expect(screen.getByText(ahmedabadVsMumbai.takeaway)).toBeOnTheScreen();
    });

    it('shows a loading state before the first answer', async () => {
      mockedCompare.mockReturnValue(new Promise(() => {}));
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
    it('lists the reasons the server gave, and does not offer a retry', async () => {
      mockedCompare.mockRejectedValue(
        new ApiError(
          'client',
          'These places cannot be compared fairly',
          422,
          'INCOMPATIBLE_DATASETS',
          [
            {
              field: 'locationIds',
              message:
                'There is no humidity data for Ahmedabad from 2017 to 2026.',
            },
            {
              field: 'locationIds',
              message: 'The units differ: % for Ahmedabad and mm for Mumbai.',
            },
          ]
        )
      );
      renderCompare(ahmedabad);
      await choose(
        'Choose the second place',
        'Mumbai',
        'City · Maharashtra · IN'
      );

      expect(
        await screen.findByText("These places can't be compared fairly")
      ).toBeOnTheScreen();
      expect(
        screen.getByText(
          '• There is no humidity data for Ahmedabad from 2017 to 2026.'
        )
      ).toBeOnTheScreen();
      expect(
        screen.getByText(
          '• The units differ: % for Ahmedabad and mm for Mumbai.'
        )
      ).toBeOnTheScreen();
      expect(
        screen.getByText('Try a different place or variable.')
      ).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
      expect(screen.queryByText('Key takeaway')).toBeNull();
    });

    it('falls back to the message when a 422 has no reasons', async () => {
      mockedCompare.mockRejectedValue(
        new ApiError(
          'client',
          'These places cannot be compared fairly',
          422,
          'INCOMPATIBLE_DATASETS'
        )
      );
      renderCompare(ahmedabad);
      await choose(
        'Choose the second place',
        'Mumbai',
        'City · Maharashtra · IN'
      );

      expect(
        await screen.findByText('• These places cannot be compared fairly')
      ).toBeOnTheScreen();
    });

    it('shows other errors with a retry that asks again', async () => {
      mockedCompare.mockRejectedValueOnce(
        new ApiError('server_waking', 'The server is waking up.')
      );
      renderCompare(ahmedabad);
      await choose(
        'Choose the second place',
        'Mumbai',
        'City · Maharashtra · IN'
      );

      expect(
        await screen.findByText('The server is waking up.')
      ).toBeOnTheScreen();
      fireEvent.press(screen.getByRole('button', { name: 'Retry' }));

      expect(await screen.findByText('Key takeaway')).toBeOnTheScreen();
    });
  });
});
