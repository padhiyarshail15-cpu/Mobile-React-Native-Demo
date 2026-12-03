import type { ClimateLocation, MonthValue } from './analysis.types';
import { buildMapMarkers } from './map-markers';
import type { MarkerPlace } from './map-markers.types';

const RESOLUTION = '0.5° latitude × 0.625° longitude grid cell';

function place(
  id: number,
  name: string,
  level: ClimateLocation['level'],
  months: MonthValue[],
  representativeNote: string | null = null
): MarkerPlace {
  return {
    location: {
      id,
      name,
      level,
      representativeNote,
      lat: 20 + id,
      lon: 70 + id,
    },
    months,
  };
}

// Every month from fromYear to toYear; the value comes from a function so a test can shape it.
function monthsFrom(
  fromYear: number,
  toYear: number,
  value: (year: number, month: number) => number | null
): MonthValue[] {
  const list: MonthValue[] = [];
  for (let year = fromYear; year <= toYear; year += 1) {
    for (let month = 1; month <= 12; month += 1) {
      list.push({ year, month, value: value(year, month) });
    }
  }
  return list;
}

// 20 °C every year from 1991, with the final year at `last`.
const steady = (toYear: number, last: number) =>
  monthsFrom(1991, toYear, year => (year === toYear ? last : 20));

describe('buildMapMarkers', () => {
  it('gives a place its last complete year, its value and its difference from its own baseline', () => {
    const result = buildMapMarkers(
      [place(1, 'Ahmedabad', 'city', steady(2025, 21.5))],
      RESOLUTION
    );

    expect(result.markers).toEqual([
      {
        id: 1,
        name: 'Ahmedabad',
        level: 'city',
        lat: 21,
        lon: 71,
        year: 2025,
        value: 21.5,
        anomaly: 1.5,
        representativeNote: null,
      },
    ]);
  });

  it('says what the numbers are, against which baseline, and how coarse they are', () => {
    const result = buildMapMarkers([], RESOLUTION);

    expect(result).toEqual({
      variable: 'temperature',
      unit: '°C',
      baseline: { period: '1991–2020' },
      resolution: RESOLUTION,
      markers: [],
    });
    expect(buildMapMarkers([], null).resolution).toBeNull();
  });

  it('keeps the note that a state or country is one point, not an area', () => {
    const note =
      'Representative point: state capital (Gandhinagar). Not a state-wide average.';

    const [marker] = buildMapMarkers(
      [place(19, 'Gujarat', 'state', steady(2025, 20), note)],
      RESOLUTION
    ).markers;

    expect(marker.level).toBe('state');
    expect(marker.representativeNote).toBe(note);
  });

  it('uses each place its own latest complete year', () => {
    const { markers } = buildMapMarkers(
      [
        place(1, 'A', 'city', steady(2025, 21)),
        place(2, 'B', 'city', steady(2024, 22)),
      ],
      RESOLUTION
    );

    expect(markers.map(m => [m.name, m.year])).toEqual([
      ['A', 2025],
      ['B', 2024],
    ]);
  });

  it('ignores a partial final year and uses the last complete one', () => {
    // 2026 has only ten real months, so 2025 is the year shown.
    const months = [
      ...monthsFrom(1991, 2025, year => (year === 2025 ? 21 : 20)),
      ...monthsFrom(2026, 2026, (_year, month) => (month <= 10 ? 30 : null)),
    ];

    const [marker] = buildMapMarkers(
      [place(1, 'A', 'city', months)],
      RESOLUTION
    ).markers;

    expect(marker.year).toBe(2025);
    expect(marker.value).toBe(21);
  });

  it('leaves out a place with no data or no complete baseline, and keeps the others', () => {
    const noBaseline = monthsFrom(2015, 2025, () => 20); // starts after 1991
    const { markers } = buildMapMarkers(
      [
        place(1, 'Has data', 'city', steady(2025, 21)),
        place(2, 'Short history', 'city', noBaseline),
        place(3, 'Nothing', 'city', []),
      ],
      RESOLUTION
    );

    expect(markers.map(m => m.name)).toEqual(['Has data']);
  });

  it('keeps the order it was given', () => {
    const { markers } = buildMapMarkers(
      [
        place(5, 'E', 'city', steady(2025, 20)),
        place(2, 'B', 'city', steady(2025, 20)),
      ],
      RESOLUTION
    );

    expect(markers.map(m => m.id)).toEqual([5, 2]);
  });
});
