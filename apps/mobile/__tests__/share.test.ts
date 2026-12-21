import { Share } from 'react-native';

import { buildShareMessage, shareClimate } from '../src/features/climate/share';
import {
  ahmedabadHistory,
  withoutHistory,
} from '../src/test-utils/historyFixtures';

describe('buildShareMessage', () => {
  it('reuses the insight so the numbers match the screen, and names the data sources', () => {
    expect(buildShareMessage(ahmedabadHistory)).toBe(
      [
        'For Ahmedabad, the average temperature in 2016–2025 was +0.6 °C compared with 1951–1980. The warmest year was 2024 (+1.1 °C). Yearly rain in 2016–2025 was +94 mm compared with 1951–1980. Humidity in 2016–2025 was +5.0% compared with 1991–2020.',
        'Data: Temperature: NASA GISS (Observed), Rain: CRU TS (Observed), Humidity: NASA POWER (Reanalysis).',
        'Shared from ClimateLens.',
      ].join('\n')
    );
  });

  it('leaves out a variable with no result', () => {
    const message = buildShareMessage(
      withoutHistory(ahmedabadHistory, 'precipitation')
    );

    expect(message).not.toContain('rain');
    expect(message).not.toContain('CRU TS');
  });

  it('returns null when nothing has a result, so nothing is shared', () => {
    expect(
      buildShareMessage(
        withoutHistory(
          ahmedabadHistory,
          'temperature',
          'precipitation',
          'humidity'
        )
      )
    ).toBeNull();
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
