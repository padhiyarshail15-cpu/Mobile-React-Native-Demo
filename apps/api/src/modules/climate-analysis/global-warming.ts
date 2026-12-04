import {
  GISTEMP_FAQ_URL,
  GISTEMP_PROVIDER,
  GISTEMP_SHORT_CREDIT,
  PREINDUSTRIAL_ADJUSTMENT_C,
  PREINDUSTRIAL_LABEL,
  PREINDUSTRIAL_REFERENCE_END_YEAR,
  PREINDUSTRIAL_REFERENCE_START_YEAR,
} from '../../providers/gistemp/datasets';

import { roundForApi } from './analysis';
import type {
  GistempGlobalDatasetInfo,
  GlobalWarming,
  GlobalYearValue,
} from './global-warming.types';
import type { RetrievalInfo } from './indicators.types';

// Pure functions: GISTEMP's global yearly anomalies (vs 1951-1980) in, the world against
// pre-industrial (1850-1900) out. Method from the GISS FAQ; see docs/climatelens/GISTEMP_SPIKE.md.

export const RECENT_MEAN_YEARS = 10;
// The Paris Agreement limits. They refer to long-term averages, which the app says next to them.
export const PARIS_THRESHOLDS = [1.5, 2];

export interface GlobalWarmingInput {
  dataset: GistempGlobalDatasetInfo | null;
  // GISTEMP J-D values relative to 1951-1980, complete years only.
  years: GlobalYearValue[];
  retrieval: RetrievalInfo | null;
}

const mean = (values: number[]) =>
  values.reduce((sum, v) => sum + v, 0) / values.length;

const unavailable = (
  reason: NonNullable<GlobalWarming['reason']>
): GlobalWarming => ({
  available: false,
  reason,
  unit: '°C',
  baseline: PREINDUSTRIAL_LABEL,
  offset: null,
  latest: null,
  recentMean: null,
  thresholds: PARIS_THRESHOLDS,
  series: [],
  method: null,
  provenance: null,
});

// What to add to a GISTEMP anomaly (vs 1951-1980) to get it against 1850-1900: the 1880-1899 mean of
// the series itself, moved by the small adjustment GISS takes from records that reach back to 1850.
export function preindustrialOffset(years: GlobalYearValue[]): number | null {
  const reference = years.filter(
    y =>
      y.year >= PREINDUSTRIAL_REFERENCE_START_YEAR &&
      y.year <= PREINDUSTRIAL_REFERENCE_END_YEAR
  );
  const needed =
    PREINDUSTRIAL_REFERENCE_END_YEAR - PREINDUSTRIAL_REFERENCE_START_YEAR + 1;
  if (reference.length < needed) {
    return null;
  }
  return -mean(reference.map(y => y.value)) - PREINDUSTRIAL_ADJUSTMENT_C;
}

export function buildGlobalWarming(input: GlobalWarmingInput): GlobalWarming {
  const years = [...input.years].sort((a, b) => a.year - b.year);
  if (years.length === 0) {
    return unavailable('no_data');
  }
  const offset = preindustrialOffset(years);
  if (offset === null) {
    return unavailable('baseline_incomplete');
  }

  const series = years.map(y => ({
    year: y.year,
    value: roundForApi(y.value + offset),
  }));
  const latest = series[series.length - 1];
  const recent = series.slice(-RECENT_MEAN_YEARS);
  const recentStart = recent[0].year;
  const recentLabel = `${recentStart}–${latest.year}`;

  return {
    available: true,
    unit: '°C',
    baseline: PREINDUSTRIAL_LABEL,
    offset: roundForApi(offset),
    latest,
    recentMean: {
      label: recentLabel,
      startYear: recentStart,
      endYear: latest.year,
      years: recent.length,
      // From the unrounded values, so rounding happens once, in the app.
      value: roundForApi(
        mean(years.slice(-RECENT_MEAN_YEARS).map(y => y.value)) + offset
      ),
    },
    thresholds: PARIS_THRESHOLDS,
    series,
    method:
      `GISTEMP global yearly anomalies (vs 1951–1980) plus ${offset.toFixed(
        2
      )} °C to compare with ${PREINDUSTRIAL_LABEL}: ` +
      `the ${PREINDUSTRIAL_REFERENCE_START_YEAR}–${PREINDUSTRIAL_REFERENCE_END_YEAR} average of the same series, adjusted by ` +
      `${PREINDUSTRIAL_ADJUSTMENT_C} °C from records that reach back to 1850, as the GISS FAQ describes. Complete years only.`,
    provenance: input.dataset
      ? {
          sourceName: GISTEMP_PROVIDER,
          shortCredit: GISTEMP_SHORT_CREDIT,
          dataset: input.dataset.name,
          sourceUrl: input.dataset.sourceUrl,
          methodUrl: GISTEMP_FAQ_URL,
          spatialResolution: input.dataset.spatialResolution,
          periodStart: String(years[0].year),
          periodEnd: String(latest.year),
          retrievedAt: input.retrieval
            ? input.retrieval.retrievedAt.toISOString()
            : null,
          providerVersion: input.retrieval
            ? input.retrieval.providerVersion
            : null,
          limitations: input.dataset.limitations,
          licence: input.dataset.licence,
          attribution: input.dataset.attribution,
        }
      : null,
  };
}
