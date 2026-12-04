import {
  presentWarming,
  warmingBand,
  warmingUnavailableMessage,
} from '../src/features/warming/present';
import {
  bengaluruWarming,
  unavailableWarming,
  warmingWith,
} from '../src/test-utils/warmingFixtures';

describe('presentWarming', () => {
  it('rounds each number once and makes the card add up', () => {
    // 24.363 → 24.4 and 0.926 → 0.9, so the earlier value shows 23.5 (not 23.4 from 23.437).
    expect(presentWarming(bengaluruWarming)).toEqual({
      baselineValue: '≈23.5',
      recentValue: '24.4',
      baselineLabel: '1951–1980',
      recentLabel: '2011–2025',
      change: '+0.9 °C',
      direction: 'up',
      band: 'moderate',
      caption: 'Increase in average temperature',
      accessibilityLabel:
        'Average temperature about 23.5 °C in 1951–1980 and 24.4 °C in 2011–2025: an increase of 0.9 °C.',
    });
  });

  it('describes a cooling', () => {
    const display = presentWarming(
      warmingWith({
        change: -0.34,
        recent: { ...bengaluruWarming.recent!, value: 18.02 },
      })
    );

    expect(display).toMatchObject({
      baselineValue: '≈18.3',
      recentValue: '18.0',
      change: '−0.3 °C',
      direction: 'down',
      band: 'cooling',
      caption: 'Decrease in average temperature',
    });
    expect(display?.accessibilityLabel).toContain('a decrease of 0.3 °C');
  });

  it('calls a change that rounds to zero "no change"', () => {
    expect(presentWarming(warmingWith({ change: 0.04 }))).toMatchObject({
      change: '0.0 °C',
      direction: 'flat',
      band: 'slight',
      caption: 'No change in average temperature',
    });
  });

  it('shows only the change when there is no recent temperature', () => {
    const display = presentWarming(
      warmingWith({
        recent: { ...bengaluruWarming.recent!, value: null },
        baseline: { ...bengaluruWarming.baseline!, value: null },
      })
    );

    expect(display).toMatchObject({
      baselineValue: null,
      recentValue: null,
      change: '+0.9 °C',
    });
    expect(display?.accessibilityLabel).toBe(
      'Average temperature in 2011–2025 compared with 1951–1980: an increase of 0.9 °C.'
    );
  });

  it('returns null when the API has no answer', () => {
    expect(presentWarming(unavailableWarming)).toBeNull();
  });
});

describe('warmingBand', () => {
  it.each([
    [-0.06, 'cooling'],
    [-0.04, 'slight'],
    [0.44, 'slight'],
    [0.46, 'moderate'],
    [1.44, 'moderate'],
    [1.46, 'high'],
    [2.3, 'high'],
  ])('puts %p in %p', (change, band) => {
    expect(warmingBand(change)).toBe(band);
  });
});

describe('warmingUnavailableMessage', () => {
  it('explains each reason', () => {
    expect(warmingUnavailableMessage('no_data')).toBe(
      'Long-term records for this place are not loaded yet.'
    );
    expect(warmingUnavailableMessage('baseline_incomplete')).toBe(
      'There are not enough 1951–1980 records near this place to compare.'
    );
    expect(warmingUnavailableMessage('recent_incomplete')).toBe(
      'There are not enough recent years of records near this place yet.'
    );
    expect(warmingUnavailableMessage(undefined)).toBe(
      'Long-term records for this place are not loaded yet.'
    );
  });
});
