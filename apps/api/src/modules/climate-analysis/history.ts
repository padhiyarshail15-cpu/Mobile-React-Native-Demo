import { CRU_PROVIDER } from '../../providers/cru-ts/datasets';
import {
  GISTEMP_BASELINE_END_YEAR,
  GISTEMP_BASELINE_START_YEAR,
  GISTEMP_PROVIDER,
  type GistempGrid,
} from '../../providers/gistemp/datasets';
import { NASA_POWER_PROVIDER } from '../../providers/nasa-power/datasets';

import {
  BASELINE_LABEL,
  BASELINE_YEARS,
  DISPLAY_UNITS,
  completeYears,
  indexMonths,
  monthKey,
  roundForApi,
  slope,
  TREND_METHOD,
} from './analysis';
import type { ClimateLocation, MonthValue } from './analysis.types';
import type {
  ClimateHistory,
  HistoryPoint,
  HistorySource,
  HistorySummary,
  HistoryTrend,
  HistoryUnavailableReason,
  HistoryVariable,
  HistoryVariableResult,
  PowerHistoryVariable,
} from './history.types';
import type { RetrievalInfo } from './indicators.types';
import { MIN_RECENT_YEARS } from './warming';

// Pure functions: stored monthly values in, "how do these years compare with the baseline?" out.
// Temperature and rain use 1951–1980, with the Home card's rule (warming.ts): at least 25 of the 30
// years complete. Humidity, wind and solar use 1991–2020, with the Metrics rule (analysis.ts): all 30 complete.

export const HISTORY_BASELINE_START = GISTEMP_BASELINE_START_YEAR;
export const HISTORY_BASELINE_END = GISTEMP_BASELINE_END_YEAR;
export const HISTORY_BASELINE_LABEL = `${HISTORY_BASELINE_START}–${HISTORY_BASELINE_END}`;
export const HISTORY_MIN_BASELINE_YEARS = 25;
export const HISTORY_MIN_TREND_YEARS = 15;
// NASA POWER has no earlier years than these.
const POWER_FIRST_YEAR: Record<PowerHistoryVariable, number> = {
  humidity: 1981,
  wind: 1981,
  solar: 1984,
};

const GRID_ORDER: GistempGrid[] = ['250km', '1200km'];

export interface HistoryInput {
  location: ClimateLocation;
  from: number;
  to: number;
  // The last full years, whatever range was asked for. They decide which temperature grid is used.
  recent: { from: number; to: number };
  // GISTEMP anomalies per grid. They are already measured against 1951–1980.
  gistemp: {
    months: Map<GistempGrid, MonthValue[]>;
    retrieval: Map<GistempGrid, RetrievalInfo>;
    datasets: Map<GistempGrid, GistempDatasetRow>;
  };
  // CRU TS monthly rain totals.
  rain: MonthlySource;
  // NASA POWER monthly means.
  power: Record<PowerHistoryVariable, MonthlySource>;
}

export interface MonthlySource {
  months: MonthValue[];
  retrieval: RetrievalInfo | undefined;
  dataset: GistempDatasetRow | undefined;
}

// The dataset rows that the provenance needs (the repository reads these from the database).
export interface GistempDatasetRow {
  name: string;
  sourceUrl: string;
  dataType: string;
  spatialResolution: string;
  licence: string;
  attribution: string;
  limitations: string[];
}

const mean = (values: number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

// Yearly anomaly-style value for a grid's monthly values: the mean of the 12 months, complete years only.
function yearlyMeans(months: MonthValue[]): Map<number, number> {
  const index = indexMonths(months);
  const out = new Map<number, number>();
  for (const year of completeYears(index)) {
    const inYear = index.get(year);
    if (inYear) {
      out.set(year, mean([...inYear.values()]));
    }
  }
  return out;
}

// Rain: the yearly total is the sum of the 12 monthly totals.
function yearlyTotals(months: MonthValue[]): Map<number, number> {
  const index = indexMonths(months);
  const out = new Map<number, number>();
  for (const year of completeYears(index)) {
    const inYear = index.get(year);
    if (inYear) {
      out.set(
        year,
        [...inYear.values()].reduce((sum, value) => sum + value, 0)
      );
    }
  }
  return out;
}

function baselineYearsIn(annual: Map<number, number>): number[] {
  return [...annual.keys()].filter(
    year => year >= HISTORY_BASELINE_START && year <= HISTORY_BASELINE_END
  );
}

// Choose the GISTEMP grid by the Home card's rule (warming.ts), so both screens show the same figures:
// the 250 km grid first (more local), then the 1200 km grid, each needing enough baseline and recent
// years. A grid with a baseline but too few recent years is used only when no grid has both.
function temperatureAnomalies(
  gistemp: HistoryInput['gistemp'],
  recent: HistoryInput['recent']
):
  | { grid: GistempGrid; annual: Map<number, number> }
  | HistoryUnavailableReason {
  let reason: HistoryUnavailableReason = 'no_data';
  let olderOnly: { grid: GistempGrid; annual: Map<number, number> } | null =
    null;
  for (const grid of GRID_ORDER) {
    const months = gistemp.months.get(grid) ?? [];
    if (!months.some(month => month.value !== null)) {
      continue;
    }
    const annual = yearlyMeans(months);
    if (baselineYearsIn(annual).length < HISTORY_MIN_BASELINE_YEARS) {
      reason = 'baseline_incomplete';
      continue;
    }
    const recentYears = [...annual.keys()].filter(
      year => year >= recent.from && year <= recent.to
    );
    if (recentYears.length >= MIN_RECENT_YEARS) {
      return { grid, annual };
    }
    olderOnly ??= { grid, annual };
  }
  return olderOnly ?? reason;
}

// Each complete year minus the mean of the baseline years.
function againstBaseline(
  annual: Map<number, number>,
  baselineYears: number[]
): { anomalies: Map<number, number>; baseline: number } {
  const baseline = mean(baselineYears.map(year => annual.get(year) as number));
  const anomalies = new Map<number, number>(
    [...annual.entries()].map(([year, value]) => [year, value - baseline])
  );
  return { anomalies, baseline };
}

function sourceFor(
  dataset: GistempDatasetRow | undefined,
  months: MonthValue[],
  retrieval: RetrievalInfo | undefined,
  provider: string,
  baseline: string
): HistorySource | null {
  if (!dataset) {
    return null;
  }
  const real = months.filter(month => month.value !== null);
  const first = real[0];
  const last = real[real.length - 1];
  return {
    sourceName: provider,
    sourceUrl: dataset.sourceUrl,
    dataset: dataset.name,
    dataType: dataset.dataType,
    spatialResolution: dataset.spatialResolution,
    baseline,
    periodStart: first ? monthKey(first.year, first.month) : null,
    periodEnd: last ? monthKey(last.year, last.month) : null,
    retrievedAt: retrieval ? retrieval.retrievedAt.toISOString() : null,
    providerVersion: retrieval ? retrieval.providerVersion : null,
    limitations: dataset.limitations,
    licence: dataset.licence,
    attribution: dataset.attribution,
  };
}

// The summary is built from the years in the requested range that have an anomaly.
function summarise(points: HistoryPoint[]): HistorySummary | null {
  const scored = points.filter(
    (point): point is HistoryPoint & { anomaly: number } =>
      point.anomaly !== null
  );
  if (scored.length === 0) {
    return null;
  }
  let highest = scored[0];
  let lowest = scored[0];
  for (const point of scored) {
    if (point.anomaly > highest.anomaly) highest = point;
    if (point.anomaly < lowest.anomaly) lowest = point;
  }
  const latest = scored[scored.length - 1];
  const extreme = (point: HistoryPoint & { anomaly: number }) => ({
    year: point.year,
    anomaly: roundForApi(point.anomaly),
  });
  return {
    years: scored.length,
    meanAnomaly: roundForApi(mean(scored.map(point => point.anomaly))),
    highest: extreme(highest),
    lowest: extreme(lowest),
    latest: extreme(latest),
  };
}

// The trend uses every complete year of the record up to the end of the range, not only the
// requested years, so a 10-year view still shows the long-term direction. It needs at least 15 years.
function trendOf(
  anomalies: Map<number, number>,
  firstYear: number,
  to: number
): HistoryTrend | null {
  const years = [...anomalies.keys()]
    .filter(year => year >= firstYear && year <= to)
    .sort((a, b) => a - b);
  if (years.length < HISTORY_MIN_TREND_YEARS) {
    return null;
  }
  return {
    perDecade: roundForApi(
      slope(
        years.map(year => ({ x: year, y: anomalies.get(year) as number }))
      ) * 10
    ),
    fromYear: years[0],
    toYear: years[years.length - 1],
    years: years.length,
    method: `${TREND_METHOD}, using ${years[0]} to ${years[years.length - 1]}`,
  };
}

function unavailable(
  variable: HistoryVariable,
  reason: HistoryUnavailableReason
): HistoryVariableResult {
  return {
    variable,
    available: false,
    reason,
    unit: DISPLAY_UNITS[variable],
    baseline: null,
    points: [],
    summary: null,
    trend: null,
    provenance: null,
  };
}

function buildTemperature(input: HistoryInput): HistoryVariableResult {
  const choice = temperatureAnomalies(input.gistemp, input.recent);
  if (typeof choice === 'string') {
    return unavailable('temperature', choice);
  }
  const { grid, annual } = choice;
  // GISTEMP measures against 1951–1980, but a few of those years can be missing here. Taking the
  // average of the complete ones away, as the Home card does, keeps the two screens equal.
  const baselineYears = baselineYearsIn(annual);
  const { anomalies } = againstBaseline(annual, baselineYears);
  const points = yearsInRange(input.from, input.to).map(year => {
    const anomaly = anomalies.get(year);
    return {
      year,
      value: null,
      anomaly: anomaly === undefined ? null : roundForApi(anomaly),
    };
  });
  return {
    variable: 'temperature',
    available: true,
    unit: DISPLAY_UNITS.temperature,
    baseline: {
      period: HISTORY_BASELINE_LABEL,
      value: null,
      years: baselineYears.length,
    },
    points,
    summary: summarise(points),
    trend: trendOf(anomalies, HISTORY_BASELINE_START, input.to),
    provenance: sourceFor(
      input.gistemp.datasets.get(grid),
      input.gistemp.months.get(grid) ?? [],
      input.gistemp.retrieval.get(grid),
      GISTEMP_PROVIDER,
      HISTORY_BASELINE_LABEL
    ),
  };
}

// What differs between rain and the NASA POWER variables: how a year adds up, and which years are "normal".
interface MeasuredRules {
  variable: 'precipitation' | PowerHistoryVariable;
  provider: string;
  annual(months: MonthValue[]): Map<number, number>;
  baselineLabel: string;
  baselineYears(annual: Map<number, number>): number[] | null;
  firstYear: number;
}

const RAIN_RULES: MeasuredRules = {
  variable: 'precipitation',
  provider: CRU_PROVIDER,
  annual: yearlyTotals,
  baselineLabel: HISTORY_BASELINE_LABEL,
  baselineYears(annual) {
    const years = baselineYearsIn(annual);
    return years.length < HISTORY_MIN_BASELINE_YEARS ? null : years;
  },
  firstYear: HISTORY_BASELINE_START,
};

const powerRules = (variable: PowerHistoryVariable): MeasuredRules => ({
  variable,
  provider: NASA_POWER_PROVIDER,
  annual: yearlyMeans,
  baselineLabel: BASELINE_LABEL,
  baselineYears(annual) {
    return BASELINE_YEARS.every(year => annual.has(year))
      ? [...BASELINE_YEARS]
      : null;
  },
  firstYear: POWER_FIRST_YEAR[variable],
});

function buildMeasured(
  rules: MeasuredRules,
  source: MonthlySource,
  { from, to }: { from: number; to: number }
): HistoryVariableResult {
  const { variable } = rules;
  if (!source.months.some(month => month.value !== null)) {
    return unavailable(variable, 'no_data');
  }
  const annual = rules.annual(source.months);
  const baselineYears = rules.baselineYears(annual);
  if (!baselineYears) {
    return unavailable(variable, 'baseline_incomplete');
  }
  const { anomalies, baseline } = againstBaseline(annual, baselineYears);
  const points = yearsInRange(Math.max(from, rules.firstYear), to).map(year => {
    const value = annual.get(year);
    const anomaly = anomalies.get(year);
    return {
      year,
      value: value === undefined ? null : roundForApi(value),
      anomaly: anomaly === undefined ? null : roundForApi(anomaly),
    };
  });
  return {
    variable,
    available: true,
    unit: DISPLAY_UNITS[variable],
    baseline: {
      period: rules.baselineLabel,
      value: roundForApi(baseline),
      years: baselineYears.length,
    },
    points,
    summary: summarise(points),
    trend: trendOf(anomalies, rules.firstYear, to),
    provenance: sourceFor(
      source.dataset,
      source.months,
      source.retrieval,
      rules.provider,
      rules.baselineLabel
    ),
  };
}

function yearsInRange(from: number, to: number): number[] {
  return Array.from(
    { length: Math.max(to - from + 1, 0) },
    (_, index) => from + index
  );
}

// The whole history screen's answer for one place and year range.
export function buildHistory(input: HistoryInput): ClimateHistory {
  return {
    location: input.location,
    baseline: {
      period: HISTORY_BASELINE_LABEL,
      startYear: HISTORY_BASELINE_START,
      endYear: HISTORY_BASELINE_END,
    },
    range: { from: input.from, to: input.to },
    variables: {
      temperature: buildTemperature(input),
      precipitation: buildMeasured(RAIN_RULES, input.rain, input),
      humidity: buildMeasured(
        powerRules('humidity'),
        input.power.humidity,
        input
      ),
      wind: buildMeasured(powerRules('wind'), input.power.wind, input),
      solar: buildMeasured(powerRules('solar'), input.power.solar, input),
    },
  };
}
