import {
  UNIT_NOTES,
  VALUE_KIND,
  dataSources,
  lastUpdated,
  metricInsight,
} from '../src/features/climate/metricDetails';
import { CLIMATE_VARIABLES } from '../src/features/climate/types';
import type {
  ClimateVariable,
  VariableIndicator,
} from '../src/features/climate/types';
import {
  ahmedabadIndicators,
  withUnavailable,
} from '../src/test-utils/climateFixtures';

const variable = (name: ClimateVariable): VariableIndicator =>
  ahmedabadIndicators.variables[name];

const all = () => CLIMATE_VARIABLES.map(name => variable(name));

describe('metricInsight', () => {
  it('says how the last complete year compares with the baseline', () => {
    expect(metricInsight(variable('temperature'))).toBe(
      'Temperature in 2025 averaged 26.7 °C, 0.9 °C below the 1991–2020 average.'
    );
  });

  it('uses "totalled" and whole millimetres for rain', () => {
    expect(metricInsight(variable('precipitation'))).toBe(
      'Rain in 2025 totalled 1096 mm, 366 mm above the 1991–2020 average.'
    );
  });

  it('says "about the same" when the difference rounds to nothing', () => {
    const temperature = variable('temperature');
    const flat = {
      ...temperature,
      lastCompleteYear: {
        ...temperature.lastCompleteYear!,
        anomaly: -0.01,
      },
    };

    expect(metricInsight(flat)).toBe(
      'Temperature in 2025 averaged 26.7 °C, about the same as the 1991–2020 average.'
    );
  });

  it('gives nothing without a complete year or without a baseline', () => {
    const temperature = variable('temperature');

    expect(
      metricInsight({ ...temperature, lastCompleteYear: undefined })
    ).toBeNull();
    expect(metricInsight({ ...temperature, baseline: undefined })).toBeNull();
    expect(
      metricInsight(
        withUnavailable(ahmedabadIndicators, 'solar').variables.solar
      )
    ).toBeNull();
  });
});

describe('unit labels', () => {
  it('has a value kind and a unit note for every variable', () => {
    CLIMATE_VARIABLES.forEach(name => {
      expect(VALUE_KIND[name]).toBeTruthy();
      expect(UNIT_NOTES[name]).toBeTruthy();
    });
  });

  it('calls rain a total and the rest averages', () => {
    expect(VALUE_KIND.precipitation).toBe('Annual total');
    expect(VALUE_KIND.temperature).toBe('Annual average');
    expect(UNIT_NOTES.precipitation).toMatch(/mm per day/);
  });
});

describe('lastUpdated', () => {
  it('is the newest retrieval date', () => {
    const [first, ...rest] = all();
    const newer = {
      ...first,
      provenance: {
        ...first.provenance!,
        retrievedAt: '2026-12-01T08:00:00.000Z',
      },
    };

    expect(lastUpdated([newer, ...rest])).toBe('2026-12-01T08:00:00.000Z');
    expect(lastUpdated(all())).toBe('2026-11-26T09:39:55.328Z');
  });

  it('is null when nothing has been retrieved', () => {
    expect(lastUpdated([])).toBeNull();
    expect(
      lastUpdated(
        CLIMATE_VARIABLES.map(
          name => withUnavailable(ahmedabadIndicators, name).variables[name]
        )
      )
    ).toBeNull();
  });
});

describe('dataSources', () => {
  it('groups variables that share a source into one entry', () => {
    expect(dataSources(all())).toEqual([
      {
        name: 'NASA POWER',
        url: 'https://power.larc.nasa.gov/docs/services/api/temporal/monthly/',
        variables: ['Temperature', 'Rain', 'Humidity', 'Wind', 'Solar'],
        dataTypes: ['Reanalysis', 'Satellite-derived'],
      },
    ]);
  });

  it('keeps sources with different links apart', () => {
    const [first, ...rest] = all();
    const other = {
      ...first,
      provenance: {
        ...first.provenance!,
        sourceUrl: 'https://example.org/doc',
      },
    };

    expect(dataSources([other, ...rest])).toHaveLength(2);
  });

  it('skips variables without a source', () => {
    expect(
      dataSources([
        withUnavailable(ahmedabadIndicators, 'solar').variables.solar,
      ])
    ).toEqual([]);
  });
});
