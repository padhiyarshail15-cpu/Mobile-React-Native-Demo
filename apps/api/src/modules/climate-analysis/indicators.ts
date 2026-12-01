import {
  NASA_POWER_PROVIDER,
  NASA_POWER_VARIABLES,
  type ClimateVariable,
} from '../../providers/nasa-power/datasets';

import {
  BASELINE_END_YEAR,
  BASELINE_LABEL,
  BASELINE_START_YEAR,
  analyseVariable,
} from './analysis';
import type { ClimateLocation, MonthValue } from './analysis.types';
import type {
  ClimateIndicators,
  ClimateSummary,
  DatasetInfo,
  Provenance,
  RetrievalInfo,
  SummaryIndicator,
  VariableIndicator,
} from './indicators.types';
import { buildInsight } from './insight';

export interface IndicatorInput {
  location: ClimateLocation;
  datasets: DatasetInfo[];
  observations: Map<ClimateVariable, MonthValue[]>;
  retrieval: Map<ClimateVariable, RetrievalInfo>;
}

// Where a variable's numbers came from. `period` is the first and last real month that is shown.
export function buildProvenance(
  dataset: DatasetInfo | undefined,
  period: { periodStart: string | null; periodEnd: string | null },
  fetched: RetrievalInfo | undefined
): Provenance | null {
  if (!dataset) {
    return null;
  }
  return {
    sourceName: NASA_POWER_PROVIDER,
    sourceUrl: dataset.sourceUrl,
    variable: dataset.name,
    sourceUnit: dataset.unit,
    dataType: dataset.dataType,
    spatialResolution: dataset.spatialResolution,
    periodStart: period.periodStart,
    periodEnd: period.periodEnd,
    baseline: BASELINE_LABEL,
    retrievedAt: fetched ? fetched.retrievedAt.toISOString() : null,
    providerVersion: fetched ? fetched.providerVersion : null,
    limitations: dataset.limitations,
    licence: dataset.licence,
    attribution: dataset.attribution,
  };
}

// Pure assembly: stored rows in, the full answer (numbers + where they came from) out.
export function buildIndicators({
  location,
  datasets,
  observations,
  retrieval,
}: IndicatorInput): ClimateIndicators {
  const variables = {} as Record<ClimateVariable, VariableIndicator>;

  for (const { variable } of NASA_POWER_VARIABLES) {
    const analysis = analyseVariable(
      variable,
      observations.get(variable) ?? []
    );
    const dataset = datasets.find(d => d.variable === variable);
    const fetched = retrieval.get(variable);

    variables[variable] = {
      ...analysis,
      provenance: buildProvenance(
        dataset,
        { periodStart: analysis.firstMonth, periodEnd: analysis.latestMonth },
        fetched
      ),
    };
  }

  return {
    location,
    baseline: {
      period: BASELINE_LABEL,
      startYear: BASELINE_START_YEAR,
      endYear: BASELINE_END_YEAR,
    },
    variables,
    insight: buildInsight(location, variables.temperature),
  };
}

export function toSummary(indicators: ClimateIndicators): ClimateSummary {
  const variables = {} as Record<ClimateVariable, SummaryIndicator>;
  for (const { variable } of NASA_POWER_VARIABLES) {
    // The trend and the yearly extremes are left out of the lighter answer.
    const {
      trend: _trend,
      lastCompleteYear: _year,
      ...rest
    } = indicators.variables[variable];
    variables[variable] = rest;
  }
  return { ...indicators, variables };
}
