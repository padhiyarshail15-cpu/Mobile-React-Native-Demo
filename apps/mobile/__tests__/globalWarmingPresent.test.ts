import {
  formatGlobal,
  globalUnavailableMessage,
  presentGlobalWarming,
} from '../src/features/globalWarming/present';
import {
  unavailableWorldWarming,
  worldWarming,
} from '../src/test-utils/globalWarmingFixtures';

describe('presentGlobalWarming', () => {
  it('shows the last year, the 10-year average and the distance to 1.5 °C', () => {
    expect(presentGlobalWarming(worldWarming)).toEqual({
      latest: '+1.38 °C',
      latestYear: 2025,
      recentMean: '+1.20 °C',
      recentLabel: '2016–2025',
      baseline: '1850–1900',
      band: 'moderate',
      thresholdNote: 'The 2016–2025 average is 0.30 °C below 1.5 °C.',
      accessibilityLabel:
        'The whole world in 2025: +1.38 °C compared with 1850–1900. Average 2016–2025: +1.20 °C. Paris Agreement limits: 1.5 °C and 2 °C, measured as long-term averages.',
    });
  });

  it('names the next limit once the first one is passed', () => {
    const display = presentGlobalWarming({
      ...worldWarming,
      latest: { year: 2040, value: 1.71 },
      recentMean: { ...worldWarming.recentMean!, value: 1.62 },
    });

    expect(display?.thresholdNote).toBe(
      'The 2016–2025 average is 0.38 °C below 2 °C.'
    );
    expect(display?.band).toBe('high');
  });

  it('says how far above the highest limit it is', () => {
    expect(
      presentGlobalWarming({
        ...worldWarming,
        recentMean: { ...worldWarming.recentMean!, value: 2.104 },
      })?.thresholdNote
    ).toBe('The 2016–2025 average is 0.10 °C above 2 °C.');
  });

  it('returns null when the API has no answer', () => {
    expect(presentGlobalWarming(unavailableWorldWarming)).toBeNull();
  });
});

describe('formatGlobal', () => {
  it.each([
    [1.3765, '+1.38 °C'],
    [-0.2535, '−0.25 °C'],
    [0.004, '0.00 °C'],
    [-0.004, '0.00 °C'],
  ])('formats %p as %p', (value, text) => {
    expect(formatGlobal(value)).toBe(text);
  });
});

describe('globalUnavailableMessage', () => {
  it('explains each reason', () => {
    expect(globalUnavailableMessage('no_data')).toBe(
      'The global temperature record is not loaded yet.'
    );
    expect(globalUnavailableMessage('baseline_incomplete')).toBe(
      'The global record is missing years it needs for the pre-industrial comparison.'
    );
  });
});
