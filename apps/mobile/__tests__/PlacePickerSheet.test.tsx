import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen } from '@testing-library/react-native';

import { PlacePickerSheet } from '../src/features/comparison/components/PlacePickerSheet';
import {
  getPopularLocations,
  searchLocations,
} from '../src/features/locations/locationsService';
import { SEARCH_DEBOUNCE_MS } from '../src/features/locations/queries';
import { useSavedStore } from '../src/features/locations/savedStore';
import type { Location } from '../src/features/locations/types';
import { renderWithProviders } from '../src/test-utils/renderWithProviders';

jest.mock('../src/features/locations/locationsService', () => ({
  searchLocations: jest.fn(),
  getPopularLocations: jest.fn(),
  getNearestLocation: jest.fn(),
}));

const mockedSearch = searchLocations as jest.MockedFunction<
  typeof searchLocations
>;
const mockedPopular = getPopularLocations as jest.MockedFunction<
  typeof getPopularLocations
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
const delhi = place({ id: 3, name: 'Delhi', admin1: 'Delhi' });

function renderSheet(
  props: Partial<React.ComponentProps<typeof PlacePickerSheet>> = {}
) {
  const onSelect = jest.fn();
  const onClose = jest.fn();
  renderWithProviders(
    <PlacePickerSheet
      title="Choose the second place"
      excludeId={null}
      onSelect={onSelect}
      onClose={onClose}
      {...props}
    />
  );
  return { onSelect, onClose };
}

describe('PlacePickerSheet', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    await AsyncStorage.clear();
    useSavedStore.setState({ saved: [] });
    mockedPopular.mockResolvedValue([ahmedabad, mumbai, delhi]);
    mockedSearch.mockResolvedValue([]);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows its title and the popular places', async () => {
    renderSheet();

    expect(screen.getByText('Choose the second place')).toBeOnTheScreen();
    // The first render in the file is slow on a busy machine, so this wait is generous.
    expect(
      await screen.findByText('Mumbai', {}, { timeout: 5000 })
    ).toBeOnTheScreen();
    expect(screen.getByText('Popular')).toBeOnTheScreen();
  });

  it('chooses a place when its row is pressed', async () => {
    const { onSelect } = renderSheet();

    fireEvent.press(
      await screen.findByLabelText('Mumbai, City · Maharashtra · IN')
    );

    expect(onSelect).toHaveBeenCalledWith(mumbai);
  });

  it('leaves out the place already chosen in the other slot', async () => {
    renderSheet({ excludeId: 2 });

    expect(await screen.findByText('Ahmedabad')).toBeOnTheScreen();
    expect(screen.queryByText('Mumbai')).toBeNull();
  });

  it("lists the saved places first, once, and not the other slot's place", async () => {
    useSavedStore.setState({ saved: [delhi, mumbai] });
    renderSheet({ excludeId: 2 });

    expect(await screen.findByText('Saved places')).toBeOnTheScreen();
    expect(await screen.findByText('Ahmedabad')).toBeOnTheScreen();
    // Delhi is saved, so it appears once (under Saved), not again under Popular.
    expect(screen.getAllByText('Delhi')).toHaveLength(1);
    expect(screen.queryByText('Mumbai')).toBeNull();
  });

  it('shows no Saved section when nothing is saved', async () => {
    renderSheet();
    await screen.findByText('Mumbai');

    expect(screen.queryByText('Saved places')).toBeNull();
  });

  it('searches after typing stops, and hides the saved places while searching', async () => {
    useSavedStore.setState({ saved: [delhi] });
    mockedSearch.mockResolvedValue([mumbai]);
    renderSheet();
    await screen.findByText('Saved places');

    fireEvent.changeText(screen.getByLabelText('Search locations'), 'mum');
    act(() => {
      jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    });

    expect(await screen.findByText('Results')).toBeOnTheScreen();
    expect(await screen.findByText('Mumbai')).toBeOnTheScreen();
    expect(screen.queryByText('Saved places')).toBeNull();
    expect(mockedSearch).toHaveBeenCalledWith({ q: 'mum' }, expect.anything());
  });

  it('asks for at least two characters', async () => {
    renderSheet();
    await screen.findByText('Mumbai');

    fireEvent.changeText(screen.getByLabelText('Search locations'), 'm');

    expect(
      screen.getByText('Type at least 2 characters to search.')
    ).toBeOnTheScreen();
    expect(mockedSearch).not.toHaveBeenCalled();
  });

  it('says so when a search finds nothing', async () => {
    renderSheet();
    await screen.findByText('Mumbai');

    fireEvent.changeText(screen.getByLabelText('Search locations'), 'zzz');
    act(() => {
      jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    });

    expect(await screen.findByText('No locations found')).toBeOnTheScreen();
  });

  it('closes from the Close button', async () => {
    const { onClose } = renderSheet();
    await screen.findByText('Mumbai');

    fireEvent.press(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalled();
  });
});
