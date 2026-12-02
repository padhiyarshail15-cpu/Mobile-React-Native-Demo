import type { ClimateLocation } from './analysis.types';
import { compareSeries } from './compare';
import type { CompareVariable } from './compare.types';
import type { Provenance } from './indicators.types';
import type { ClimateTimeseries } from './timeseries.types';

const RESOLUTION = '0.5° latitude × 0.625° longitude grid cell';

const ahmedabad: ClimateLocation = {
  id: 1,
  name: 'Ahmedabad',
  level: 'city',
  representativeNote: null,
  lat: 23.02,
  lon: 72.57,
};
const mumbai: ClimateLocation = {
  id: 2,
  name: 'Mumbai',
  level: 'city',
  representativeNote: null,
  lat: 19.07,
  lon: 72.88,
};
const gujarat: ClimateLocation = {
  id: 19,
  name: 'Gujarat',
  level: 'state',
  representativeNote: 'Representative point: state capital (Gandhinagar).',
  lat: 23.22,
  lon: 72.65,
};

function provenance(overrides: Partial<Provenance> = {}): Provenance {
  return {
    sourceName: 'NASA POWER',
    sourceUrl: 'https://power.larc.nasa.gov/',
    variable: 'Temperature at 2 Meters',
    sourceUnit: 'C',
    dataType: 'reanalysis',
    spatialResolution: RESOLUTION,
    periodStart: '2022-01',
    periodEnd: '2025-12',
    baseline: '1991–2020',
    retrievedAt: null,
    providerVersion: null,
    limitations: [],
    licence: '',
    attribution: '',
    ...overrides,
  };
}

interface SeriesOptions {
  variable?: CompareVariable;
  unit?: string;
  baseline?: number | null;
  baselinePeriod?: string;
  provenance?: Provenance | null;
}

// A yearly series for the given years. A null value is a gap.
function series(
  location: ClimateLocation,
  byYear: [number, number | null][],
  options: SeriesOptions = {}
): ClimateTimeseries {
  const {
    variable = 'temperature',
    unit = '°C',
    baseline = 27,
    baselinePeriod = '1991–2020',
  } = options;
  return {
    location,
    variable,
    unit,
    granularity: 'year',
    from: byYear[0][0],
    to: byYear[byYear.length - 1][0],
    baseline:
      baseline === null
        ? null
        : { period: baselinePeriod, value: baseline, years: 30, monthly: null },
    points: byYear.map(([year, value]) => ({
      period: String(year),
      value,
      status: value === null ? ('missing' as const) : ('ok' as const),
      monthsWithData: value === null ? 0 : 12,
      completeness: value === null ? 0 : 100,
    })),
    stats: null,
    provenance:
      options.provenance === undefined ? provenance() : options.provenance,
  };
}

function ok(result: ReturnType<typeof compareSeries>) {
  if (!result.ok) {
    throw new Error(
      `Expected a comparison, got: ${result.reasons.join(' | ')}`
    );
  }
  return result.comparison;
}

const ahmedabadYears: [number, number | null][] = [
  [2022, 27.46],
  [2023, 27.090833],
  [2024, 27.388333],
  [2025, 26.731667],
];

describe('compareSeries', () => {
  it('lines up the years of both places and gives each year its difference (b minus a)', () => {
    const a = series(ahmedabad, ahmedabadYears, { baseline: 27.653583 });
    const b = series(
      mumbai,
      [
        [2022, 26.4625],
        [2023, 27.010833],
        [2024, 27.2075],
        [2025, 26.618333],
      ],
      { baseline: 27.2 }
    );

    const comparison = ok(compareSeries('temperature', a, b));

    expect(comparison.points).toEqual([
      { period: '2022', a: 27.46, b: 26.4625, difference: -0.9975 },
      { period: '2023', a: 27.090833, b: 27.010833, difference: -0.08 },
      { period: '2024', a: 27.388333, b: 27.2075, difference: -0.180833 },
      { period: '2025', a: 26.731667, b: 26.618333, difference: -0.113334 },
    ]);
    expect(comparison.overlap).toEqual({ from: 2022, to: 2025, years: 4 });
    expect(comparison.unit).toBe('°C');
    expect(comparison.baseline).toEqual({ period: '1991–2020' });
    expect(comparison.locations.map(l => l.resolution)).toEqual([
      RESOLUTION,
      RESOLUTION,
    ]);
    expect(comparison.locations[0]).toMatchObject({
      id: 1,
      lat: 23.02,
      lon: 72.57,
    });
  });

  it('gives each place its own latest value and difference from its own baseline', () => {
    const a = series(ahmedabad, ahmedabadYears, { baseline: 27.653583 });
    const b = series(
      mumbai,
      [
        [2022, 26],
        [2023, 26],
        [2024, 26],
        [2025, 26.618333],
      ],
      {
        baseline: 27.2,
      }
    );

    const { summaries } = ok(compareSeries('temperature', a, b));

    expect(summaries[0]).toEqual({
      locationId: 1,
      baseline: 27.653583,
      year: 2025,
      value: 26.731667,
      anomaly: -0.921916,
    });
    expect(summaries[1]).toEqual({
      locationId: 2,
      baseline: 27.2,
      year: 2025,
      value: 26.618333,
      anomaly: -0.581667,
    });
  });

  describe('takeaway', () => {
    it('says "about the same" when the places are closer than the threshold', () => {
      const a = series(ahmedabad, ahmedabadYears, { baseline: 27.653583 });
      const b = series(
        mumbai,
        [
          [2022, 26],
          [2023, 26],
          [2024, 26],
          [2025, 26.618333],
        ],
        {
          baseline: 27.2,
        }
      );

      expect(ok(compareSeries('temperature', a, b)).takeaway).toBe(
        'In 2025, the average temperature was 26.7 °C in Ahmedabad and 26.6 °C in Mumbai, about the same. ' +
          'Compared with the 1991–2020 average for each place, Ahmedabad was 0.9 °C below average and Mumbai was 0.6 °C below average.'
      );
    });

    it('names the warmer place and by how much', () => {
      const a = series(ahmedabad, ahmedabadYears, { baseline: 27.653583 });
      const b = series(
        mumbai,
        [
          [2022, 27],
          [2023, 27],
          [2024, 27],
          [2025, 28.1],
        ],
        {
          baseline: 27.2,
        }
      );

      expect(ok(compareSeries('temperature', a, b)).takeaway).toBe(
        'In 2025, the average temperature was 26.7 °C in Ahmedabad and 28.1 °C in Mumbai, so Mumbai was 1.4 °C warmer than Ahmedabad. ' +
          'Compared with the 1991–2020 average for each place, Ahmedabad was 0.9 °C below average and Mumbai was 0.9 °C above average.'
      );
    });

    it('uses whole millimetres and "wetter" for rainfall', () => {
      const a = series(
        ahmedabad,
        [
          [2024, 700],
          [2025, 640.4],
        ],
        {
          variable: 'precipitation',
          unit: 'mm',
          baseline: 730,
        }
      );
      const b = series(
        mumbai,
        [
          [2024, 2300],
          [2025, 2400.6],
        ],
        {
          variable: 'precipitation',
          unit: 'mm',
          baseline: 2300,
        }
      );

      expect(ok(compareSeries('precipitation', a, b)).takeaway).toBe(
        'In 2025, the total rainfall was 640 mm in Ahmedabad and 2401 mm in Mumbai, so Mumbai was 1760 mm wetter than Ahmedabad. ' +
          'Compared with the 1991–2020 average for each place, Ahmedabad was 90 mm below average and Mumbai was 101 mm above average.'
      );
    });

    it('writes values as % and differences in percentage points for humidity', () => {
      const a = series(
        ahmedabad,
        [
          [2024, 55],
          [2025, 57.8],
        ],
        {
          variable: 'humidity',
          unit: '%',
          baseline: 55,
        }
      );
      const b = series(
        mumbai,
        [
          [2024, 62],
          [2025, 62],
        ],
        {
          variable: 'humidity',
          unit: '%',
          baseline: 62.5,
        }
      );

      expect(ok(compareSeries('humidity', a, b)).takeaway).toBe(
        'In 2025, the average relative humidity was 58% in Ahmedabad and 62% in Mumbai, so Mumbai was 4.2 percentage points more humid than Ahmedabad. ' +
          'Compared with the 1991–2020 average for each place, Ahmedabad was 2.8 percentage points above average and Mumbai was close to average.'
      );
    });

    it('calls a place that is not a city "the representative point for …"', () => {
      const a = series(ahmedabad, [
        [2024, 27],
        [2025, 27],
      ]);
      const b = series(gujarat, [
        [2024, 29],
        [2025, 29],
      ]);

      expect(ok(compareSeries('temperature', a, b)).takeaway).toContain(
        'in Ahmedabad and 29.0 °C in the representative point for Gujarat, so the representative point for Gujarat was 2.0 °C warmer than Ahmedabad.'
      );
    });
  });

  describe('gaps', () => {
    it('keeps a gap as null and compares only the years both places have', () => {
      const a = series(ahmedabad, [
        [2022, 27],
        [2023, null],
        [2024, 28],
        [2025, null],
      ]);
      const b = series(mumbai, [
        [2022, 26],
        [2023, 26.5],
        [2024, null],
        [2025, null],
      ]);

      const comparison = ok(compareSeries('temperature', a, b));

      expect(comparison.points.map(p => p.difference)).toEqual([
        -1,
        null,
        null,
        null,
      ]);
      expect(comparison.overlap).toEqual({ from: 2022, to: 2022, years: 1 });
      expect(comparison.summaries[0].year).toBe(2022);
    });
  });

  describe('disclosed differences', () => {
    it('has none for two cities with different values', () => {
      const a = series(ahmedabad, [
        [2024, 27],
        [2025, 28],
      ]);
      const b = series(mumbai, [
        [2024, 26],
        [2025, 29],
      ]);

      expect(ok(compareSeries('temperature', a, b)).differences).toEqual([]);
    });

    it('discloses a representative point and a different kind of place', () => {
      const a = series(ahmedabad, [
        [2024, 27],
        [2025, 28],
      ]);
      const b = series(gujarat, [
        [2024, 26],
        [2025, 29],
      ]);

      expect(ok(compareSeries('temperature', a, b)).differences).toEqual([
        'Gujarat is shown by one representative point, not an average over the whole state.',
        'Ahmedabad is a city and Gujarat is a state, so the two places are not the same kind of area.',
      ]);
    });

    it('says when two places have identical values, which means one grid cell', () => {
      const values: [number, number][] = [
        [2023, 27.1],
        [2024, 27.4],
        [2025, 26.7],
      ];
      const a = series(ahmedabad, values);
      const b = series(gujarat, values);

      const { differences } = ok(compareSeries('temperature', a, b));

      expect(differences).toContain(
        `Both places have the same value in every year compared. They probably fall in the same grid cell (${RESOLUTION}), so this data cannot tell them apart.`
      );
    });

    it('does not claim one grid cell from a single matching year', () => {
      const a = series(ahmedabad, [[2025, 27]]);
      const b = series(mumbai, [[2025, 27]]);

      expect(ok(compareSeries('temperature', a, b)).differences).toEqual([]);
    });

    it('discloses grid cells of different sizes', () => {
      const a = series(ahmedabad, [
        [2024, 27],
        [2025, 28],
      ]);
      const b = series(
        mumbai,
        [
          [2024, 26],
          [2025, 29],
        ],
        {
          provenance: provenance({ spatialResolution: '1° × 1° grid cell' }),
        }
      );

      expect(ok(compareSeries('temperature', a, b)).differences).toEqual([
        `The grid cells differ in size: ${RESOLUTION} for Ahmedabad and 1° × 1° grid cell for Mumbai.`,
      ]);
    });
  });

  describe('refuses an unfair comparison and says why', () => {
    const fine = () =>
      series(mumbai, [
        [2024, 26],
        [2025, 29],
      ]);

    function reasons(a: ClimateTimeseries, b: ClimateTimeseries): string[] {
      const result = compareSeries('temperature', a, b);
      if (result.ok) {
        throw new Error('Expected a refusal');
      }
      return result.reasons;
    }

    it('when a place has no data', () => {
      const none = series(
        ahmedabad,
        [
          [2024, null],
          [2025, null],
        ],
        { provenance: null }
      );

      expect(reasons(none, fine())).toEqual([
        'There is no temperature data for Ahmedabad from 2024 to 2025.',
      ]);
    });

    it('names both places when both have no data', () => {
      const none = (location: ClimateLocation) =>
        series(
          location,
          [
            [2024, null],
            [2025, null],
          ],
          { provenance: null }
        );

      expect(reasons(none(ahmedabad), none(mumbai))).toHaveLength(2);
    });

    it('treats a dataset with no real month in the range as no data', () => {
      const empty = series(
        ahmedabad,
        [
          [2024, null],
          [2025, null],
        ],
        {
          baseline: null,
          provenance: provenance({ periodStart: null, periodEnd: null }),
        }
      );

      expect(reasons(empty, fine())).toEqual([
        'There is no temperature data for Ahmedabad from 2024 to 2025.',
      ]);
    });

    it('when a place has an incomplete baseline', () => {
      const a = series(
        ahmedabad,
        [
          [2024, 27],
          [2025, 28],
        ],
        { baseline: null }
      );

      expect(reasons(a, fine())).toEqual([
        'The 1991–2020 baseline for Ahmedabad is incomplete, so its temperature cannot be compared.',
      ]);
    });

    it('when no year has a value for both places', () => {
      const a = series(ahmedabad, [
        [2024, 27],
        [2025, null],
      ]);
      const b = series(mumbai, [
        [2024, null],
        [2025, 29],
      ]);

      expect(reasons(a, b)).toEqual([
        'No year from 2024 to 2025 has a value for both places.',
      ]);
    });

    it('when the units differ', () => {
      const a = series(ahmedabad, [
        [2024, 27],
        [2025, 28],
      ]);
      const b = series(
        mumbai,
        [
          [2024, 80],
          [2025, 84],
        ],
        { unit: '°F' }
      );

      expect(reasons(a, b)).toEqual([
        'The units differ: °C for Ahmedabad and °F for Mumbai.',
      ]);
    });

    it('when the datasets differ', () => {
      const a = series(ahmedabad, [
        [2024, 27],
        [2025, 28],
      ]);
      const b = series(
        mumbai,
        [
          [2024, 26],
          [2025, 29],
        ],
        {
          provenance: provenance({ dataType: 'satellite_derived' }),
        }
      );

      expect(reasons(a, b)).toEqual([
        'The datasets differ: NASA POWER reanalysis for Ahmedabad and NASA POWER satellite_derived for Mumbai.',
      ]);
    });

    it('when the baseline periods differ', () => {
      const a = series(ahmedabad, [
        [2024, 27],
        [2025, 28],
      ]);
      const b = series(
        mumbai,
        [
          [2024, 26],
          [2025, 29],
        ],
        {
          baselinePeriod: '1981–2010',
        }
      );

      expect(reasons(a, b)).toEqual([
        'The baseline periods differ: 1991–2020 and 1981–2010.',
      ]);
    });

    it('when the time steps differ', () => {
      const a = series(ahmedabad, [
        [2024, 27],
        [2025, 28],
      ]);
      const b = {
        ...series(mumbai, [
          [2024, 26],
          [2025, 29],
        ]),
        granularity: 'month' as const,
      };

      expect(reasons(a, b)).toEqual([
        'The two series do not use the same time step.',
      ]);
    });
  });
});
