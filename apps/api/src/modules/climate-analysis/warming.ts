import {
  GISTEMP_BASELINE_END_YEAR,
  GISTEMP_BASELINE_START_YEAR,
  GISTEMP_DATASETS,
  GISTEMP_PROVIDER,
  GISTEMP_SHORT_CREDIT,
  type GistempGrid,
} from '../../providers/gistemp/datasets';

import { completeYears, indexMonths, monthKey, roundForApi } from './analysis';
import type { ClimateLocation, MonthValue } from './analysis.types';
import { buildProvenance } from './indicators';
import type { DatasetInfo, RetrievalInfo } from './indicators.types';
import type {
  ClimateWarming,
  GistempDatasetInfo,
  WarmingSource,
  WarmingUnavailableReason,
} from './warming.types';

// Pure functions: stored months in, "how much warmer is it here?" out.
// Rules in docs/climatelens/GISTEMP_SPIKE.md.

export const WARMING_BASELINE_LABEL = `${GISTEMP_BASELINE_START_YEAR}–${GISTEMP_BASELINE_END_YEAR}`;
// "Recent" is the last full years, the same period the location screen shows. The caller says which.
export const RECENT_YEARS = 10;
// 25 of 30 years (above 80%): a few missing station years barely move a 30-year mean.
export const MIN_BASELINE_YEARS = 25;
// 8 of 10, so one or two missing station years do not move a place to an older or coarser series.
export const MIN_RECENT_YEARS = 8;

// The 250 km grid is more local; the 1200 km grid fills its gaps.
const GRID_ORDER: GistempGrid[] = GISTEMP_DATASETS.map(d => d.grid);

export interface WarmingInput {
  location: ClimateLocation;
  // The recent years, first and last included.
  from: number;
  to: number;
  gistemp: {
    datasets: GistempDatasetInfo[];
    months: Map<GistempGrid, MonthValue[]>;
    retrieval: Map<GistempGrid, RetrievalInfo>;
  };
  temperature: {
    dataset: DatasetInfo | undefined;
    months: MonthValue[];
    retrieval: RetrievalInfo | undefined;
  };
}

type YearMeans = Map<number, number>;

// The mean of each year that has all 12 months.
function yearlyMeans(months: MonthValue[]): YearMeans {
  const index = indexMonths(months);
  const means: YearMeans = new Map();
  for (const year of completeYears(index)) {
    const values = [...(index.get(year) as Map<number, number>).values()];
    means.set(year, values.reduce((sum, v) => sum + v, 0) / values.length);
  }
  return means;
}

const mean = (values: number[]) =>
  values.reduce((sum, v) => sum + v, 0) / values.length;

const label = (start: number, end: number) =>
  start === end ? String(start) : `${start}–${end}`;

function monthBounds(months: MonthValue[]) {
  const real = months.filter(m => m.value !== null);
  if (real.length === 0) {
    return { periodStart: null, periodEnd: null };
  }
  const first = real[0];
  const last = real[real.length - 1];
  return {
    periodStart: monthKey(first.year, first.month),
    periodEnd: monthKey(last.year, last.month),
  };
}

interface GridChoice {
  grid: GistempGrid;
  baselineYears: number[];
  recentYears: number[];
  // True when NASA POWER has every recent year too, so temperatures can be shown.
  withTemperature: boolean;
  anomalies: YearMeans;
}

function chooseGrid(
  input: WarmingInput,
  temperature: YearMeans
): GridChoice | WarmingUnavailableReason {
  let reason: WarmingUnavailableReason = 'no_data';

  for (const grid of GRID_ORDER) {
    const months = input.gistemp.months.get(grid) ?? [];
    if (!months.some(m => m.value !== null)) {
      continue;
    }
    const anomalies = yearlyMeans(months);
    const years = [...anomalies.keys()];
    const baselineYears = years.filter(
      y => y >= GISTEMP_BASELINE_START_YEAR && y <= GISTEMP_BASELINE_END_YEAR
    );
    if (baselineYears.length < MIN_BASELINE_YEARS) {
      if (reason === 'no_data') reason = 'baseline_incomplete';
      continue;
    }

    const recent = years.filter(y => y >= input.from && y <= input.to);
    const shared = recent.filter(y => temperature.has(y));
    if (shared.length >= MIN_RECENT_YEARS) {
      return {
        grid,
        baselineYears,
        recentYears: shared,
        withTemperature: true,
        anomalies,
      };
    }
    if (recent.length >= MIN_RECENT_YEARS) {
      return {
        grid,
        baselineYears,
        recentYears: recent,
        withTemperature: false,
        anomalies,
      };
    }
    reason = 'recent_incomplete';
  }
  return reason;
}

function changeSource(
  input: WarmingInput,
  grid: GistempGrid
): WarmingSource | null {
  const dataset = input.gistemp.datasets.find(d => d.grid === grid);
  if (!dataset) {
    return null;
  }
  const fetched = input.gistemp.retrieval.get(grid);
  return {
    sourceName: GISTEMP_PROVIDER,
    shortCredit: GISTEMP_SHORT_CREDIT,
    dataset: dataset.name,
    grid,
    sourceUrl: dataset.sourceUrl,
    spatialResolution: dataset.spatialResolution,
    baseline: WARMING_BASELINE_LABEL,
    ...monthBounds(input.gistemp.months.get(grid) ?? []),
    retrievedAt: fetched ? fetched.retrievedAt.toISOString() : null,
    providerVersion: fetched ? fetched.providerVersion : null,
    limitations: dataset.limitations,
    licence: dataset.licence,
    attribution: dataset.attribution,
  };
}

export function buildWarming(input: WarmingInput): ClimateWarming {
  const temperature = yearlyMeans(input.temperature.months);
  const choice = chooseGrid(input, temperature);

  if (typeof choice === 'string') {
    return {
      location: input.location,
      available: false,
      reason: choice,
      unit: '°C',
      method: null,
      grid: null,
      change: null,
      baseline: null,
      recent: null,
      provenance: { change: null, temperature: null },
    };
  }

  const { grid, baselineYears, recentYears, withTemperature, anomalies } =
    choice;
  const change =
    mean(recentYears.map(y => anomalies.get(y) as number)) -
    mean(baselineYears.map(y => anomalies.get(y) as number));
  const recentValue = withTemperature
    ? mean(recentYears.map(y => temperature.get(y) as number))
    : null;

  const recentStart = recentYears[0];
  const recentEnd = recentYears[recentYears.length - 1];
  const recentLabel = label(recentStart, recentEnd);

  const temperatureProvenance = withTemperature
    ? buildProvenance(
        input.temperature.dataset,
        {
          periodStart: monthKey(recentStart, 1),
          periodEnd: monthKey(recentEnd, 12),
        },
        input.temperature.retrieval
      )
    : null;

  const method = withTemperature
    ? `Change: GISTEMP yearly anomalies, ${recentLabel} average minus ${WARMING_BASELINE_LABEL} average. ` +
      `${recentLabel} temperature: NASA POWER yearly average over the same years. ` +
      `${WARMING_BASELINE_LABEL} temperature: estimated as that temperature minus the change. Complete years only.`
    : `Change: GISTEMP yearly anomalies, ${recentLabel} average minus ${WARMING_BASELINE_LABEL} average. Complete years only.`;

  return {
    location: input.location,
    available: true,
    unit: '°C',
    method,
    grid,
    change: roundForApi(change),
    baseline: {
      label: WARMING_BASELINE_LABEL,
      startYear: GISTEMP_BASELINE_START_YEAR,
      endYear: GISTEMP_BASELINE_END_YEAR,
      years: baselineYears.length,
      value: recentValue === null ? null : roundForApi(recentValue - change),
      estimated: true,
    },
    recent: {
      label: recentLabel,
      startYear: recentStart,
      endYear: recentEnd,
      years: recentYears.length,
      value: recentValue === null ? null : roundForApi(recentValue),
    },
    provenance: {
      change: changeSource(input, grid),
      temperature: temperatureProvenance
        ? { ...temperatureProvenance, baseline: WARMING_BASELINE_LABEL }
        : null,
    },
  };
}
