import { Share } from 'react-native';

import { buildShareMessage, shareClimate } from '../src/features/climate/share';
import { ahmedabadIndicators } from '../src/test-utils/climateFixtures';

describe('buildShareMessage', () => {
  it('reuses the insight so the numbers match the screen, and names the data source', () => {
    expect(buildShareMessage(ahmedabadIndicators)).toBe(
      [
        'For Ahmedabad, the average temperature in Jan–Oct 2026 was 29.4 °C, 0.8 °C above the 1991–2020 average for the same months of 28.6 °C.',
        'Data: NASA POWER (Reanalysis), 0.5° latitude × 0.625° longitude grid cell.',
        'Shared from ClimateLens.',
      ].join('\n')
    );
  });

  it('returns null when there is no insight, so nothing is shared', () => {
    expect(
      buildShareMessage({ ...ahmedabadIndicators, insight: null })
    ).toBeNull();
  });

  it('returns null when the temperature has no source', () => {
    const data = {
      ...ahmedabadIndicators,
      variables: {
        ...ahmedabadIndicators.variables,
        temperature: {
          ...ahmedabadIndicators.variables.temperature,
          provenance: null,
        },
      },
    };

    expect(buildShareMessage(data)).toBeNull();
  });
});

describe('shareClimate', () => {
  it('opens the share sheet with the message', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });

    await shareClimate('Hello');

    expect(share).toHaveBeenCalledWith({ message: 'Hello' });
  });

  it('does not throw when the share sheet fails to open', async () => {
    jest.spyOn(Share, 'share').mockRejectedValue(new Error('no share sheet'));

    await expect(shareClimate('Hello')).resolves.toBeUndefined();
  });
});
