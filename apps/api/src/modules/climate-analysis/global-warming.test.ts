import { readFileSync } from 'node:fs';
import path from 'node:path';

import {
  GISTEMP_ATTRIBUTION,
  GISTEMP_GLOBAL_DATASET,
  GISTEMP_LICENCE,
  GISTEMP_SOURCE_URL,
} from '../../providers/gistemp/datasets';
import { parseGlobalCsv } from '../../providers/gistemp/global';

import {
  buildGlobalWarming,
  preindustrialOffset,
  type GlobalWarmingInput,
} from './global-warming';

// The real GISTEMP file, downloaded 2026-12-04.
const realYears = parseGlobalCsv(
  readFileSync(
    path.join(
      __dirname,
      '../../providers/gistemp/fixtures/GLB.Ts+dSST-2026-12-04.csv'
    ),
    'utf8'
  )
);

const dataset = {
  id: 9,
  name: GISTEMP_GLOBAL_DATASET.name,
  unit: GISTEMP_GLOBAL_DATASET.unit,
  dataType: GISTEMP_GLOBAL_DATASET.dataType,
  spatialResolution: GISTEMP_GLOBAL_DATASET.spatialResolution,
  sourceUrl: GISTEMP_SOURCE_URL,
  licence: GISTEMP_LICENCE,
  attribution: GISTEMP_ATTRIBUTION,
  limitations: GISTEMP_GLOBAL_DATASET.limitations,
};

const input = (
  years = realYears,
  overrides: Partial<GlobalWarmingInput> = {}
): GlobalWarmingInput => ({
  dataset,
  years,
  retrieval: {
    retrievedAt: new Date('2026-12-04T08:00:00Z'),
    providerVersion: 'v4 (2026-11-12)',
  },
  ...overrides,
});

describe('preindustrialOffset', () => {
  it('matches the ~0.19 °C that GISS gives for 1850-1900', () => {
    // 1880-1899 averages -0.2245 °C; minus the 0.038 °C adjustment.
    expect(preindustrialOffset(realYears)).toBeCloseTo(0.1865, 6);
  });

  it('needs every year of 1880-1899', () => {
    expect(
      preindustrialOffset(realYears.filter(y => y.year !== 1890))
    ).toBeNull();
  });
});

describe('buildGlobalWarming', () => {
  it('reproduces NASA: 2024 was about 1.47 °C above 1850-1900', () => {
    const result = buildGlobalWarming(input());

    // 1.28 + 0.1865, which NASA rounds to 1.47.
    expect(result.series.find(y => y.year === 2024)?.value).toBe(1.4665);
  });

  it('gives the last complete year and the 10-year average', () => {
    const result = buildGlobalWarming(input());

    expect(result.available).toBe(true);
    expect(result.baseline).toBe('1850–1900');
    expect(result.offset).toBe(0.1865);
    expect(result.latest).toEqual({ year: 2025, value: 1.3765 });
    expect(result.recentMean).toEqual({
      label: '2016–2025',
      startYear: 2016,
      endYear: 2025,
      years: 10,
      value: 1.2005,
    });
    expect(result.thresholds).toEqual([1.5, 2]);
    expect(result.series).toHaveLength(146);
    expect(result.series[0]).toEqual({ year: 1880, value: 0.0065 });
    expect(result.method).toContain('plus 0.19 °C');
  });

  it('says where the numbers come from', () => {
    const { provenance } = buildGlobalWarming(input());

    expect(provenance).toMatchObject({
      sourceName: 'NASA GISS',
      shortCredit: 'NASA GISS/GISTEMP',
      methodUrl: 'https://data.giss.nasa.gov/gistemp/faq/',
      periodStart: '1880',
      periodEnd: '2025',
      retrievedAt: '2026-12-04T08:00:00.000Z',
      providerVersion: 'v4 (2026-11-12)',
    });
  });

  it('sorts the years before using them', () => {
    const result = buildGlobalWarming(input([...realYears].reverse()));

    expect(result.latest?.year).toBe(2025);
  });

  it('is unavailable without data', () => {
    expect(buildGlobalWarming(input([]))).toMatchObject({
      available: false,
      reason: 'no_data',
      series: [],
      latest: null,
    });
  });

  it('is unavailable when 1880-1899 has a gap', () => {
    expect(
      buildGlobalWarming(input(realYears.filter(y => y.year !== 1885)))
    ).toMatchObject({ available: false, reason: 'baseline_incomplete' });
  });

  it('leaves provenance empty without a dataset row', () => {
    expect(
      buildGlobalWarming(input(realYears, { dataset: null })).provenance
    ).toBeNull();
  });
});
