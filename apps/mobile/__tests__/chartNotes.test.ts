import {
  chartHeading,
  gapNote,
  sourceLine,
} from '../src/features/climate/chartNotes';
import type {
  PointStatus,
  Provenance,
  SeriesPoint,
} from '../src/features/climate/types';
import { ahmedabadIndicators } from '../src/test-utils/climateFixtures';

function point(
  period: string,
  value: number | null,
  status: PointStatus = value === null ? 'missing' : 'ok',
  monthsWithData = value === null ? 0 : 12
): SeriesPoint {
  return {
    period,
    value,
    status,
    monthsWithData,
    completeness: Math.round((monthsWithData / 12) * 100),
  };
}

const provenance: Provenance = {
  ...ahmedabadIndicators.variables.temperature.provenance!,
  periodStart: '2017-01',
  periodEnd: '2026-10',
};

describe('chartHeading', () => {
  it('names the kind of value and its unit', () => {
    expect(chartHeading('temperature', 'year', '°C')).toBe(
      'Yearly average (°C)'
    );
    expect(chartHeading('humidity', 'month', '%')).toBe('Monthly average (%)');
    expect(chartHeading('solar', 'year', 'kWh/m²/day')).toBe(
      'Yearly average (kWh/m²/day)'
    );
  });

  it('calls rain a total', () => {
    expect(chartHeading('precipitation', 'year', 'mm')).toBe(
      'Yearly total (mm)'
    );
    expect(chartHeading('precipitation', 'month', 'mm')).toBe(
      'Monthly total (mm)'
    );
  });
});

describe('gapNote', () => {
  it('is null when every point has a value', () => {
    expect(gapNote([point('2024', 27), point('2025', 28)], 'year')).toBeNull();
    expect(gapNote([], 'year')).toBeNull();
  });

  it('explains a partial current year', () => {
    expect(
      gapNote([point('2025', 27), point('2026', null, 'partial', 10)], 'year')
    ).toBe('2026 has 10 of 12 months, so it is left out of the line.');
  });

  it('explains a year with no data', () => {
    expect(gapNote([point('2024', null), point('2025', 27)], 'year')).toBe(
      '2024 has no data and is left out of the line.'
    );
  });

  it('counts several yearly gaps', () => {
    expect(
      gapNote(
        [
          point('2022', null),
          point('2023', 27),
          point('2024', null, 'partial', 4),
        ],
        'year'
      )
    ).toBe(
      '2 years do not have all 12 months of data and are left out of the line.'
    );
  });

  it('explains monthly gaps', () => {
    const months = [
      point('2026-01', 20, 'ok', 1),
      point('2026-02', null, 'missing', 0),
    ];

    expect(gapNote(months, 'month')).toBe(
      'Feb 2026 has no data and is left blank.'
    );
    expect(
      gapNote([...months, point('2026-03', null, 'missing', 0)], 'month')
    ).toBe('2 months have no data and are left blank.');
  });
});

describe('sourceLine', () => {
  it('names the source, its kind and the months really used, for yearly charts', () => {
    expect(sourceLine(provenance, 'year')).toBe(
      'Source: NASA POWER · Reanalysis · data Jan 2017 – Oct 2026'
    );
  });

  it('leaves the data months out of monthly charts, which name their own window', () => {
    expect(sourceLine(provenance, 'month')).toBe(
      'Source: NASA POWER · Reanalysis'
    );
  });

  it('drops the months when the API did not give them', () => {
    expect(
      sourceLine({ ...provenance, periodStart: null, periodEnd: null }, 'year')
    ).toBe('Source: NASA POWER · Reanalysis');
  });

  it('is null without provenance', () => {
    expect(sourceLine(null, 'year')).toBeNull();
  });

  it('says satellite-derived for solar', () => {
    const solar = ahmedabadIndicators.variables.solar.provenance!;
    expect(sourceLine(solar, 'month')).toBe(
      'Source: NASA POWER · Satellite-derived'
    );
  });
});
