import { GistempError } from './errors';
import { writeGridFixture } from './fixtures/writeGridFixture';
import { readAnomalyGrid } from './grid';
import { pointSeries } from './normalise';

// A 3 x 4 grid with 2° cells like GISTEMP's, two years from 1951.
const lat = [11, 13, 15];
const lon = [-179, 75, 77, 179];

// Each cell gets a recognisable value: month index + lat index / 10 + lon index / 100.
const value = (t: number, i: number, j: number) =>
  Math.round((t + i / 10 + j / 100) * 100) / 100;

function grid(overrides: Partial<Parameters<typeof writeGridFixture>[0]> = {}) {
  return writeGridFixture({
    lat,
    lon,
    startYear: 1951,
    monthCount: 24,
    value,
    ...overrides,
  });
}

describe('readAnomalyGrid', () => {
  it('reads the months from "days since 1800-01-01"', () => {
    const { months } = readAnomalyGrid(grid());

    expect(months).toHaveLength(24);
    expect(months[0]).toEqual({ year: 1951, month: 1 });
    expect(months[11]).toEqual({ year: 1951, month: 12 });
    expect(months[23]).toEqual({ year: 1952, month: 12 });
  });

  it('picks the cell nearest to a point', () => {
    const reader = readAnomalyGrid(grid());

    // Bengaluru (12.97 N, 77.59 E) is in the cell centred on 13 N, 77 E.
    expect(reader.nearestCell(12.97, 77.59)).toEqual({
      latIndex: 1,
      lonIndex: 2,
      lat: 13,
      lon: 77,
    });
  });

  it('wraps longitude around the date line', () => {
    const reader = readAnomalyGrid(grid());

    // 179.9 E is 0.9° from 179 E but also 1.1° from -179 (181 E): 179 wins.
    expect(reader.nearestCell(15, 179.9).lon).toBe(179);
    // -179.9 is 0.9° from -179 and 1.1° from 179.
    expect(reader.nearestCell(15, -179.9).lon).toBe(-179);
    // 180 is exactly between, and the first one found wins.
    expect(reader.nearestCell(15, 180).lon).toBe(-179);
  });

  it('decodes scale_factor and keeps the precision of the file', () => {
    const reader = readAnomalyGrid(grid());
    const series = reader.series(reader.nearestCell(13, 77));

    expect(series[0]).toBe(0.12);
    expect(series[5]).toBe(5.12);
    expect(series[23]).toBe(23.12);
  });

  it('turns the fill value into null', () => {
    const reader = readAnomalyGrid(
      grid({ value: (t, i, j) => (t === 3 ? null : value(t, i, j)) })
    );
    const series = reader.series(reader.nearestCell(11, 75));

    expect(series[2]).toBe(2.01);
    expect(series[3]).toBeNull();
    expect(series[4]).toBe(4.01);
  });

  it('reads negative anomalies', () => {
    const reader = readAnomalyGrid(grid({ value: () => -1.37 }));

    expect(reader.series(reader.nearestCell(11, 75))[0]).toBe(-1.37);
  });

  it('rejects bytes that are not NetCDF', () => {
    expect(() => readAnomalyGrid(new Uint8Array([1, 2, 3, 4, 5]))).toThrow(
      GistempError
    );
  });

  it('rejects anomalies in another unit', () => {
    expect(() => readAnomalyGrid(grid({ units: 'degC' }))).toThrow(
      'tempanomaly is in "degC", expected "K"'
    );
  });

  it('rejects a different dimension order', () => {
    expect(() =>
      readAnomalyGrid(grid({ dimensionOrder: ['time', 'lon', 'lat'] }))
    ).toThrow('expected (time, lat, lon)');
  });

  it('rejects time in other units', () => {
    expect(() =>
      readAnomalyGrid(grid({ timeUnits: 'months since 1800-01-01' }))
    ).toThrow('expected days since a date');
  });

  it('rejects months that skip or repeat', () => {
    const origin = Date.UTC(1800, 0, 1);
    const day = (year: number, month: number) =>
      (Date.UTC(year, month - 1, 15) - origin) / 86_400_000;

    expect(() =>
      readAnomalyGrid(
        grid({
          monthCount: 3,
          timeValues: [day(1951, 1), day(1951, 2), day(1951, 4)],
        })
      )
    ).toThrow('not consecutive');
  });
});

describe('pointSeries', () => {
  it('returns monthly rows from 1951 with the cell centre', () => {
    const result = pointSeries(readAnomalyGrid(grid()), {
      lat: 12.97,
      lon: 77.59,
    });

    expect(result.cell).toEqual({ lat: 13, lon: 77 });
    expect(result.observations).toHaveLength(24);
    expect(result.observations[0]).toEqual({
      periodStart: '1951-01-01',
      value: 0.12,
    });
    expect(result.firstMonth).toBe('1951-01-01');
    expect(result.latestMonth).toBe('1952-12-01');
  });

  it('starts at the requested year', () => {
    const result = pointSeries(
      readAnomalyGrid(grid()),
      { lat: 13, lon: 77 },
      1952
    );

    expect(result.observations).toHaveLength(12);
    expect(result.firstMonth).toBe('1952-01-01');
  });

  it('drops unpublished months at the ends but keeps gaps in between', () => {
    const reader = readAnomalyGrid(
      grid({
        value: (t, i, j) =>
          t === 0 || t === 5 || t >= 22 ? null : value(t, i, j),
      })
    );

    const result = pointSeries(reader, { lat: 13, lon: 77 });

    expect(result.firstMonth).toBe('1951-02-01');
    expect(result.latestMonth).toBe('1952-10-01');
    expect(result.observations).toHaveLength(21);
    expect(result.observations[4]).toEqual({
      periodStart: '1951-06-01',
      value: null,
    });
  });

  it('returns nothing for a cell with no data', () => {
    const result = pointSeries(readAnomalyGrid(grid({ value: () => null })), {
      lat: 13,
      lon: 77,
    });

    expect(result).toEqual({
      cell: { lat: 13, lon: 77 },
      observations: [],
      firstMonth: null,
      latestMonth: null,
    });
  });
});
