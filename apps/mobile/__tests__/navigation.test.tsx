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
});
