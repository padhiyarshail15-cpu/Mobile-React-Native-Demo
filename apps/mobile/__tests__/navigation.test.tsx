import { NavigationContainer } from '@react-navigation/native';
import { fireEvent, screen } from '@testing-library/react-native';

import {
  getClimateIndicators,
  getClimateSummary,
} from '../src/features/climate/climateService';
import { useSelectedLocationStore } from '../src/features/locations/selectedLocationStore';
import RootNavigator from '../src/navigation/RootNavigator';
import {
  ahmedabadIndicators,
  ahmedabadSummary,
} from '../src/test-utils/climateFixtures';
import { renderWithProviders } from '../src/test-utils/renderWithProviders';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

jest.mock('../src/features/climate/climateService', () => ({
  getClimateSummary: jest.fn(),
  getClimateIndicators: jest.fn(),
}));

function renderNavigation() {
  return renderWithProviders(
    <NavigationContainer>
      <RootNavigator />
    </NavigationContainer>
  );
}

describe('RootNavigator', () => {
  beforeEach(() => {
    (getClimateSummary as jest.Mock).mockResolvedValue(ahmedabadSummary);
    (getClimateIndicators as jest.Mock).mockResolvedValue(ahmedabadIndicators);
    useSelectedLocationStore.setState({ selected: null });
  });

  it('shows the four tabs and opens Home first', () => {
    renderNavigation();

    ['Home', 'Explore', 'Ask AI', 'Profile'].forEach(label => {
      expect(screen.getByRole('button', { name: label })).toBeOnTheScreen();
    });
    expect(screen.getByText('Choose a location')).toBeOnTheScreen();
  });

  it('switches to the tapped tab', () => {
    renderNavigation();

    fireEvent.press(screen.getByRole('button', { name: 'Ask AI' }));

    expect(screen.getByTestId('placeholder-title')).toHaveTextContent('Ask AI');
  });

  it('opens Location details from Home and shows its tabs', async () => {
    useSelectedLocationStore.setState({
      selected: {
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
      },
    });
    renderNavigation();

    fireEvent.press(
      await screen.findByRole('button', { name: 'Location details' })
    );

    expect(
      await screen.findByRole('button', { name: 'Metrics' })
    ).toBeOnTheScreen();
    expect(getClimateIndicators).toHaveBeenCalledWith(1, expect.anything());
  });
});
