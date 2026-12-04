import { render, screen } from '@testing-library/react-native';

import AppContainer from '../src/app/AppContainer';
import { getGlobalWarming } from '../src/features/globalWarming/globalWarmingService';
import { worldWarming } from '../src/test-utils/globalWarmingFixtures';

// SafeAreaProvider renders nothing until native insets arrive, so use the library's Jest mock.
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

// Home asks for the world numbers straight away, so the request is answered here.
jest.mock('../src/features/globalWarming/globalWarmingService', () => ({
  getGlobalWarming: jest.fn(),
}));

describe('AppContainer', () => {
  beforeEach(() => {
    (getGlobalWarming as jest.Mock).mockResolvedValue(worldWarming);
  });

  it('renders the home tab and the five tabs', async () => {
    render(<AppContainer />);

    expect(
      await screen.findByText('Understand your local climate')
    ).toBeOnTheScreen();
    for (const tab of ['Home', 'Explore', 'Ask AI', 'Learn', 'Profile']) {
      expect(screen.getByRole('button', { name: tab })).toBeOnTheScreen();
    }
  });
});
