import { fireEvent, screen } from '@testing-library/react-native';
import * as maps from 'react-native-maps';

import { ApiError } from '../src/api/errorMapper';
import { getMapMarkers } from '../src/features/map/mapService';
import ClimateMapScreen from '../src/screens/ClimateMapScreen';
import { mapMarkersFixture } from '../src/test-utils/mapFixtures';
import { renderWithProviders } from '../src/test-utils/renderWithProviders';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

jest.mock('../src/features/map/mapService', () => ({
  getMapMarkers: jest.fn(),
}));

// The native map is replaced by apps/mobile/__mocks__/react-native-maps.js, which records every
// camera move here.
const mockFit = (maps as unknown as { mockFitToCoordinates: jest.Mock })
  .mockFitToCoordinates;

const mockedMarkers = getMapMarkers as jest.MockedFunction<
  typeof getMapMarkers
>;

const world = mapMarkersFixture.markers.map(marker => ({
  latitude: marker.lat,
  longitude: marker.lon,
}));
const india = [
  { latitude: 6, longitude: 67 },
  { latitude: 36, longitude: 98 },
];

describe('ClimateMapScreen', () => {
  beforeEach(() => {
    mockFit.mockClear();
    mockedMarkers.mockReset();
    mockedMarkers.mockResolvedValue(mapMarkersFixture);
  });

  it('shows a loading state, then the markers', async () => {
    renderWithProviders(<ClimateMapScreen />);

    expect(screen.getByText('Loading the map…')).toBeOnTheScreen();
    expect(await screen.findByTestId('marker-1')).toBeOnTheScreen();
    expect(screen.queryByText('Loading the map…')).toBeNull();
  });

  describe('markers', () => {
    it('shows each place with its signed difference from usual', async () => {
      renderWithProviders(<ClimateMapScreen />);
      await screen.findByTestId('marker-1');

      // Ahmedabad and Gujarat are both −0.9; London and the United Kingdom are both +1.1.
      expect(screen.getAllByText('−0.9')).toHaveLength(2);
      expect(screen.getAllByText('+1.1')).toHaveLength(2);
      expect(screen.getByText('+1.2')).toBeOnTheScreen();
      expect(screen.getByText('0.0')).toBeOnTheScreen();
    });

    it('names each marker for screen readers, with its unit and baseline', async () => {
      renderWithProviders(<ClimateMapScreen />);
      await screen.findByTestId('marker-1');

      expect(
        screen.getByLabelText(
          'Ahmedabad: −0.9 °C compared with the 1991–2020 average'
        )
      ).toBeOnTheScreen();
      expect(
        screen.getByLabelText(
          'São Paulo: +1.2 °C compared with the 1991–2020 average'
        )
      ).toBeOnTheScreen();
    });

    it('colours a place by how far it is from its own usual', async () => {
      renderWithProviders(<ClimateMapScreen />);

      // −0.92 is in the blue "−1" step, +0.02 in the near-white middle, +1.14 in the "+1" step.
      expect(await screen.findByTestId('marker-1')).toHaveStyle({
        backgroundColor: '#4393C3',
      });
      expect(screen.getByTestId('marker-7')).toHaveStyle({
        backgroundColor: '#F7F7F7',
      });
      expect(screen.getByTestId('marker-29')).toHaveStyle({
        backgroundColor: '#D6604D',
      });
    });

    it('keeps the text readable on dark and light fills', async () => {
      renderWithProviders(<ClimateMapScreen />);
      await screen.findByTestId('marker-1');

      // Dark blue and red get white text; the near-white middle gets dark text.
      expect(screen.getAllByText('−0.9')[0]).toHaveStyle({ color: '#FFFFFF' });
      expect(screen.getByText('0.0')).toHaveStyle({ color: '#111827' });
    });

    it('draws a city as a circle and a state or country as a rounded square', async () => {
      renderWithProviders(<ClimateMapScreen />);
      await screen.findByTestId('marker-1');

      expect(screen.getByTestId('marker-1')).toHaveStyle({ borderRadius: 999 });
      expect(screen.getByTestId('marker-19')).toHaveStyle({ borderRadius: 6 });
      expect(screen.getByTestId('marker-40')).toHaveStyle({ borderRadius: 6 });
    });

    it('draws areas before cities, so a city is not hidden under its state', async () => {
      renderWithProviders(<ClimateMapScreen />);
      await screen.findByTestId('marker-1');

      const order = screen
        .getAllByTestId(/^marker-/)
        .map(node => node.props.testID);

      expect(order).toEqual([
        'marker-19', // Gujarat
        'marker-40', // United Kingdom
        'marker-1', // Ahmedabad
        'marker-7', // Hyderabad
        'marker-29', // London
        'marker-34', // São Paulo
      ]);
    });
  });

  describe('legend', () => {
    it('says what the colours mean, for which year and against which baseline', async () => {
      renderWithProviders(<ClimateMapScreen />);

      expect(
        await screen.findByText(
          "Difference from each place's 1991–2020 average, in °C, for 2025"
        )
      ).toBeOnTheScreen();
    });

    it('shows the seven steps from cooler to warmer, in the colours the markers use', async () => {
      renderWithProviders(<ClimateMapScreen />);
      await screen.findByText(/Difference from each place's/);

      const swatches = screen.getAllByTestId('legend-swatch');
      expect(swatches).toHaveLength(7);
      expect(swatches[0]).toHaveStyle({ backgroundColor: '#2166AC' });
      expect(swatches[3]).toHaveStyle({ backgroundColor: '#F7F7F7' });
      expect(swatches[6]).toHaveStyle({ backgroundColor: '#B2182B' });
      ['≤ −1.5', '0', '+0.5', '≥ +1.5'].forEach(label => {
        expect(screen.getByText(label)).toBeOnTheScreen();
      });
    });

    it('explains the shapes and how coarse the numbers are', async () => {
      renderWithProviders(<ClimateMapScreen />);
      await screen.findByText(/Difference from each place's/);

      expect(screen.getByText('City')).toBeOnTheScreen();
      expect(
        screen.getByText('One point for a state, district or country')
      ).toBeOnTheScreen();
      expect(
        screen.getByText(
          'Each value is an average over a 0.5° latitude × 0.625° longitude grid cell.'
        )
      ).toBeOnTheScreen();
    });
  });

  describe('camera', () => {
    it('fits every place once the map and the markers are ready', async () => {
      renderWithProviders(<ClimateMapScreen />);
      await screen.findByTestId('marker-1');

      expect(mockFit).toHaveBeenCalledTimes(1);
      expect(mockFit).toHaveBeenCalledWith(
        world,
        expect.objectContaining({ animated: false })
      );
    });

    it('moves to India and back to the world with the chips', async () => {
      renderWithProviders(<ClimateMapScreen />);
      await screen.findByTestId('marker-1');
      expect(
        screen.getByRole('button', { name: 'World', selected: true })
      ).toBeOnTheScreen();

      fireEvent.press(screen.getByRole('button', { name: 'India' }));

      expect(mockFit).toHaveBeenLastCalledWith(
        india,
        expect.objectContaining({ animated: true })
      );
      expect(
        screen.getByRole('button', { name: 'India', selected: true })
      ).toBeOnTheScreen();

      fireEvent.press(screen.getByRole('button', { name: 'World' }));

      expect(mockFit).toHaveBeenLastCalledWith(
        world,
        expect.objectContaining({ animated: true })
      );
    });

    it('does not fit again when the screen re-renders', async () => {
      renderWithProviders(<ClimateMapScreen />);
      await screen.findByTestId('marker-1');
      fireEvent.press(screen.getByRole('button', { name: 'India' }));
      mockFit.mockClear();

      fireEvent.press(screen.getByRole('button', { name: 'India' }));

      expect(mockFit).toHaveBeenCalledTimes(1);
    });
  });

  describe('when there is nothing to show', () => {
    it('says so when no place has data, and shows no legend', async () => {
      mockedMarkers.mockResolvedValue({ ...mapMarkersFixture, markers: [] });
      renderWithProviders(<ClimateMapScreen />);

      expect(await screen.findByText('No places to show')).toBeOnTheScreen();
      expect(screen.queryByText(/Difference from each place's/)).toBeNull();
      expect(mockFit).not.toHaveBeenCalled();
    });

    it('shows the error and retries on press', async () => {
      mockedMarkers.mockRejectedValueOnce(
        new ApiError('server_waking', 'The server is waking up.')
      );
      renderWithProviders(<ClimateMapScreen />);

      expect(
        await screen.findByText('The server is waking up.')
      ).toBeOnTheScreen();
      fireEvent.press(screen.getByRole('button', { name: 'Retry' }));

      expect(await screen.findByTestId('marker-1')).toBeOnTheScreen();
      expect(mockedMarkers).toHaveBeenCalledTimes(2);
    });
  });
});
