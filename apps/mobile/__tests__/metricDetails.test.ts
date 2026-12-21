import {
  UNIT_NOTES,
  amountRows,
  dataSources,
  metricInsight,
} from '../src/features/climate/metricDetails';
import { CLIMATE_VARIABLES } from '../src/features/climate/types';
import type {
  ClimateVariable,
  HistoryVariableResult,
} from '../src/features/climate/types';
import {
  ahmedabadHistory,
  withoutHistory,
} from '../src/test-utils/historyFixtures';

const result = (name: ClimateVariable): HistoryVariableResult =>
  ahmedabadHistory.variables[name];

const all = () => CLIMATE_VARIABLES.map(name => result(name));

describe('metricInsight', () => {
  it('compares the years and the latest year with the baseline', () => {
    expect(metricInsight(result('temperature'))).toBe(
      '2022–2024 was 0.6 °C warmer than the 1951–1980 average. The latest year, 2024, was 1.1 °C warmer.'
    );
  });

  it('uses the word of the variable, above and below', () => {
    expect(metricInsight(result('precipitation'))).toContain(
      'was 94 mm wetter than the 1951–1980 average.'
    );
    expect(metricInsight(result('wind'))).toContain(
      'was 0.12 m/s calmer than the 1991–2020 average.'
    );
  });

  it('says "about the same" when the difference rounds to nothing', () => {
    const temperature = result('temperature');
    const summary = temperature.summary;
    const flat = {
      ...temperature,
      summary: summary && { ...summary, meanAnomaly: -0.01 },
    };

    expect(metricInsight(flat)).toContain(
      'was about the same as the 1951–1980 average.'
    );
  });

  it('gives nothing without a comparison', () => {
    expect(
      metricInsight(withoutHistory(ahmedabadHistory, 'solar').variables.solar)
    ).toBeNull();
  });
});

describe('amountRows', () => {
  it('gives the average of the baseline and of the years shown', () => {
    expect(amountRows(result('precipitation'))).toEqual([
      { label: '1951–1980 average', value: '810 mm' },
      { label: '2022–2024 average', value: '904 mm' },
    ]);
  });

  it('is empty when only the change is known', () => {
    expect(amountRows(result('temperature'))).toEqual([]);
  });
});

describe('unit notes', () => {
  it('has one for every variable', () => {
    CLIMATE_VARIABLES.forEach(name => {
      expect(UNIT_NOTES[name]).toBeTruthy();
    });
  });
});

describe('dataSources', () => {
  it('groups variables that share a source, with the newest download', () => {
    const solar = result('solar');
    const newer = {
      ...solar,
      provenance: solar.provenance && {
        ...solar.provenance,
        retrievedAt: '2026-12-10T08:00:00.000Z',
      },
    };
    const sources = dataSources([...all().slice(0, 4), newer]);

    expect(sources.map(source => source.name)).toEqual([
      'NASA GISS',
      'CRU TS',
      'NASA POWER',
    ]);
    expect(sources[2]).toMatchObject({
      variables: ['Humidity', 'Wind', 'Solar'],
      dataTypes: ['Reanalysis', 'Satellite-derived'],
      retrievedAt: '2026-12-10T08:00:00.000Z',
    });
  });

  it('skips variables without a source', () => {
    expect(dataSources([{ ...result('solar'), provenance: null }])).toEqual([]);
  });
});
