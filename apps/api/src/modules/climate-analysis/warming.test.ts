import {
  GISTEMP_ATTRIBUTION,
  GISTEMP_DATASETS,
  GISTEMP_LICENCE,
  GISTEMP_SOURCE_URL,
  type GistempGrid,
} from '../../providers/gistemp/datasets';
import {
  NASA_POWER_ATTRIBUTION,
  NASA_POWER_LICENCE,
  NASA_POWER_SOURCE_URL,
  NASA_POWER_VARIABLES,
} from '../../providers/nasa-power/datasets';

import type { MonthValue } from './analysis.types';
import type { DatasetInfo } from './indicators.types';
import { buildWarming, type WarmingInput } from './warming';

const bengaluru = {
  id: 7,
  name: 'Bengaluru',
  level: 'city' as const,
  representativeNote: null,
  lat: 12.97,
  lon: 77.59,
};

// Every month of `from`..`to`, with the year's value (or null for a missing year).
function months(
  from: number,
  to: number,
  value: (year: number) => number | null
): MonthValue[] {
  const list: MonthValue[] = [];
  for (let year = from; year <= to; year += 1) {
    for (let month = 1; month <= 12; month += 1) {
      list.push({ year, month, value: value(year) });
    }
  }
  return list;
}

const gistempDatasets = GISTEMP_DATASETS.map((d, i) => ({
  id: 50 + i,
  name: d.name,
  grid: d.grid,
  unit: d.unit,
  dataType: d.dataType,
  spatialResolution: d.spatialResolution,
  sourceUrl: GISTEMP_SOURCE_URL,
  licence: GISTEMP_LICENCE,
  attribution: GISTEMP_ATTRIBUTION,
  limitations: d.limitations,
}));

const t2m = NASA_POWER_VARIABLES[0];
const temperatureDataset: DatasetInfo = {
  id: 1,
  name: t2m.name,
  variable: 'temperature',
  unit: t2m.unit,
  dataType: t2m.dataType,
  spatialResolution: t2m.spatialResolution,
  sourceUrl: NASA_POWER_SOURCE_URL,
  licence: NASA_POWER_LICENCE,
  attribution: NASA_POWER_ATTRIBUTION,
  limitations: t2m.limitations,
};

// Baseline years average 0 (alternating ±0.2); 2011-2025 sit at +0.9; 2026 is partial.
const warmingAnomalies = (year: number) =>
  year <= 1980 ? (year % 2 === 0 ? 0.2 : -0.2) : year >= 2011 ? 0.9 : 0.4;

function input(
  overrides: {
    grids?: Partial<Record<GistempGrid, MonthValue[]>>;
    temperature?: MonthValue[];
  } = {}
): WarmingInput {
  const grids = overrides.grids ?? {
    '250km': months(1951, 2025, warmingAnomalies),
    '1200km': months(1951, 2025, () => 5),
  };
  return {
    location: bengaluru,
    from: 2016,
    to: 2025,
    gistemp: {
      datasets: gistempDatasets,
      months: new Map(
        Object.entries(grids) as Array<[GistempGrid, MonthValue[]]>
      ),
      retrieval: new Map([
        [
          '250km',
          {
            retrievedAt: new Date('2026-12-03T10:00:00Z'),
            providerVersion: 'v4 (2026-11-10)',
          },
        ],
      ]),
    },
    temperature: {
      dataset: temperatureDataset,
      months: overrides.temperature ?? [
        ...months(2011, 2025, year => 25 + (year - 2018) * 0.01),
        // 2026 is partial, so it never counts.
        ...months(2026, 2026, () => 40).slice(0, 9),
      ],
      retrieval: {
        retrievedAt: new Date('2026-11-26T10:00:00Z'),
        providerVersion: 'v2.10.1',
      },
    },
  };
}

describe('buildWarming', () => {
  it('compares the last ten years with 1951-1980', () => {
    const result = buildWarming(input());

    expect(result.available).toBe(true);
    expect(result.grid).toBe('250km');
    expect(result.change).toBe(0.9);
    expect(result.recent).toEqual({
      label: '2016–2025',
      startYear: 2016,
      endYear: 2025,
      years: 10,
      value: 25.025,
    });
    expect(result.baseline).toEqual({
      label: '1951–1980',
      startYear: 1951,
      endYear: 1980,
      years: 30,
      value: 24.125,
      estimated: true,
    });
    expect(result.unit).toBe('°C');
    expect(result.method).toContain('estimated');
  });

  it('says where both numbers come from', () => {
    const { provenance } = buildWarming(input());

    expect(provenance.change).toMatchObject({
      sourceName: 'NASA GISS',
      shortCredit: 'NASA GISS/GISTEMP',
      grid: '250km',
      baseline: '1951–1980',
      periodStart: '1951-01',
      periodEnd: '2025-12',
      retrievedAt: '2026-12-03T10:00:00.000Z',
      providerVersion: 'v4 (2026-11-10)',
      attribution: GISTEMP_ATTRIBUTION,
    });
    expect(provenance.temperature).toMatchObject({
      sourceName: 'NASA POWER',
      periodStart: '2016-01',
      periodEnd: '2025-12',
      baseline: '1951–1980',
      providerVersion: 'v2.10.1',
    });
  });

  it('averages only the baseline years that are complete', () => {
    // 1951-1953 miss a month, so 27 baseline years remain. Their mean is -0.1, so the change grows by 0.1.
    const anomalies = months(1951, 2025, year =>
      year <= 1980 ? -0.1 : 0.9
    ).filter(m => !(m.year <= 1953 && m.month === 6));

    const result = buildWarming(input({ grids: { '250km': anomalies } }));

    expect(result.grid).toBe('250km');
    expect(result.baseline?.years).toBe(27);
    expect(result.change).toBe(1);
  });

  it('falls back to the 1200 km grid when the 250 km baseline is too thin', () => {
    const thin = months(1951, 2025, year =>
      year <= 1980 && year >= 1975 ? null : 0.9
    );

    const result = buildWarming(
      input({
        grids: {
          '250km': thin,
          '1200km': months(1951, 2025, year => (year <= 1980 ? 0 : 1.2)),
        },
      })
    );

    expect(result.grid).toBe('1200km');
    expect(result.change).toBe(1.2);
    expect(result.provenance.change?.grid).toBe('1200km');
    // No download info was given for 1200 km.
    expect(result.provenance.change?.retrievedAt).toBeNull();
  });

  it('uses the 1200 km grid when there is no 250 km data at all', () => {
    const result = buildWarming(
      input({
        grids: { '1200km': months(1951, 2025, y => (y <= 1980 ? 0 : 0.7)) },
      })
    );

    expect(result.grid).toBe('1200km');
    expect(result.change).toBe(0.7);
  });

  it('only counts recent years that both datasets have', () => {
    // NASA POWER is missing 2018, so it is left out of both averages.
    const temperature = months(2011, 2025, year => (year === 2018 ? null : 25));
    const anomalies = months(1951, 2025, year =>
      year <= 1980 ? 0 : year === 2018 ? 9 : 1
    );

    const result = buildWarming(
      input({ grids: { '250km': anomalies }, temperature })
    );

    expect(result.recent).toMatchObject({
      label: '2016–2025',
      years: 9,
      value: 25,
    });
    expect(result.change).toBe(1);
  });

  it('reports a cooling as a negative change', () => {
    const result = buildWarming(
      input({
        grids: { '250km': months(1951, 2025, y => (y <= 1980 ? 0 : -0.4)) },
        temperature: months(2011, 2025, () => 18),
      })
    );

    expect(result.change).toBe(-0.4);
    expect(result.baseline?.value).toBe(18.4);
  });

  it('still gives the change when NASA POWER has no recent temperature', () => {
    const result = buildWarming(input({ temperature: [] }));

    expect(result.available).toBe(true);
    expect(result.change).toBe(0.9);
    expect(result.recent?.value).toBeNull();
    expect(result.baseline?.value).toBeNull();
    expect(result.provenance.temperature).toBeNull();
    expect(result.method).not.toContain('NASA POWER');
  });

  it('is unavailable without any GISTEMP data', () => {
    const result = buildWarming(input({ grids: {} }));

    expect(result).toMatchObject({
      available: false,
      reason: 'no_data',
      change: null,
      baseline: null,
      recent: null,
      grid: null,
    });
  });

  it('is unavailable when no grid has 25 baseline years', () => {
    const result = buildWarming(
      input({
        grids: {
          '250km': months(1960, 2025, () => 1),
          '1200km': months(1957, 2025, () => 1),
        },
      })
    );

    expect(result).toMatchObject({
      available: false,
      reason: 'baseline_incomplete',
    });
  });

  it('is unavailable when fewer than 8 recent years are complete', () => {
    const result = buildWarming(
      input({ grids: { '250km': months(1951, 2019, () => 1) } })
    );

    expect(result).toMatchObject({
      available: false,
      reason: 'recent_incomplete',
    });
  });
});
