import type {
  ClimateLocation,
  CurrentPeriod,
  VariableAnalysis,
} from './analysis.types';
import { buildInsight } from './insight';

const city: ClimateLocation = {
  id: 1,
  name: 'Ahmedabad',
  level: 'city',
  representativeNote: null,
  lat: 23.02,
  lon: 72.57,
};

const state: ClimateLocation = {
  id: 19,
  name: 'Gujarat',
  level: 'state',
  representativeNote: 'Representative point: state capital (Gandhinagar).',
  lat: 23.22,
  lon: 72.65,
};

const temperature = (current: Partial<CurrentPeriod>): VariableAnalysis => ({
  variable: 'temperature',
  available: true,
  unit: '°C',
  firstMonth: '1981-01',
  latestMonth: '2026-09',
  current: {
    kind: 'year_to_date',
    label: 'Jan–Sep 2026',
    year: 2026,
    months: 9,
    value: 28.9,
    baselineSamePeriod: 27.9,
    anomaly: 1,
    ...current,
  },
});

describe('buildInsight', () => {
  it('says "above" with the size of the gap, the months and the baseline', () => {
    expect(buildInsight(city, temperature({}))).toBe(
      'For Ahmedabad, the average temperature in Jan–Sep 2026 was 28.9 °C, 1.0 °C above the 1991–2020 average for the same months of 27.9 °C.'
    );
  });

  it('says "below" for a negative anomaly and never shows a minus sign', () => {
    const text = buildInsight(
      city,
      temperature({
        kind: 'last_complete_year',
        label: '2025',
        year: 2025,
        months: 12,
        value: 26.73,
        baselineSamePeriod: 27.65,
        anomaly: -0.92,
      })
    );

    expect(text).toBe(
      'For Ahmedabad, the average temperature in 2025 was 26.7 °C, 0.9 °C below the 1991–2020 average of 27.7 °C.'
    );
    expect(text).not.toContain('-');
  });

  it('says "close to" under 0.25 °C either way, but not at exactly 0.25', () => {
    expect(buildInsight(city, temperature({ anomaly: 0.24 }))).toContain(
      'close to the 1991–2020 average'
    );
    expect(buildInsight(city, temperature({ anomaly: -0.24 }))).toContain(
      'close to'
    );
    expect(buildInsight(city, temperature({ anomaly: 0.25 }))).toContain(
      'above'
    );
    expect(buildInsight(city, temperature({ anomaly: -0.25 }))).toContain(
      'below'
    );
  });

  it('names the representative point for a state, not the state itself', () => {
    expect(buildInsight(state, temperature({}))).toContain(
      'For the representative point for Gujarat,'
    );
  });

  it('explains a fallback to the last complete year', () => {
    const text = buildInsight(
      city,
      temperature({
        kind: 'last_complete_year',
        label: '2025',
        year: 2025,
        months: 12,
        fallbackReason: 'too_few_months',
        partialYear: 2026,
      })
    );

    expect(text).toContain(
      '2026 does not have enough months of data yet, so the last complete year is shown.'
    );
  });

  it('makes no claim about causes or the future', () => {
    const text = buildInsight(city, temperature({})) as string;

    expect(text).not.toMatch(
      /because|caused|due to|climate change|will |forecast/i
    );
  });

  it('returns null when temperature has nothing to compare', () => {
    expect(
      buildInsight(city, {
        variable: 'temperature',
        available: false,
        reason: 'no_data',
        unit: '°C',
        firstMonth: null,
        latestMonth: null,
      })
    ).toBeNull();
  });
});
