import { AppError } from '../../middleware/AppError';
import { NASA_POWER_START_YEAR } from '../../providers/nasa-power/datasets';

import { BASELINE_END_YEAR, BASELINE_START_YEAR } from './analysis';
import type { ClimateAnalysisRepository } from './climate-analysis.repository';
import type { TimeseriesQuery } from './climate-analysis.schemas';
import { buildIndicators, toSummary } from './indicators';
import type { ClimateIndicators, ClimateSummary } from './indicators.types';
import { buildTimeseries } from './timeseries';
import type { ClimateTimeseries } from './timeseries.types';

export interface ClimateAnalysisService {
  indicators(locationId: number): Promise<ClimateIndicators>;
  summary(locationId: number): Promise<ClimateSummary>;
  timeseries(query: TimeseriesQuery): Promise<ClimateTimeseries>;
}

export function createClimateAnalysisService(
  repository: ClimateAnalysisRepository,
  now: () => Date = () => new Date()
): ClimateAnalysisService {
  async function load(locationId: number): Promise<ClimateIndicators> {
    const location = await repository.findLocation(locationId);
    if (!location) {
      throw new AppError(404, 'LOCATION_NOT_FOUND', 'Location not found');
    }

    const [datasets, observations, retrieval] = await Promise.all([
      repository.listDatasets(),
      repository.monthlyObservations(locationId),
      repository.retrievalInfo(locationId),
    ]);

    return buildIndicators({ location, datasets, observations, retrieval });
  }

  return {
    indicators: load,
    async summary(locationId) {
      return toSummary(await load(locationId));
    },
    async timeseries(query) {
      const from = query.from ?? NASA_POWER_START_YEAR;
      const to = query.to ?? now().getUTCFullYear();
      if (from > to) {
        throw new AppError(
          400,
          'INVALID_RANGE',
          'from must be the same year or earlier than to'
        );
      }

      const location = await repository.findLocation(query.locationId);
      if (!location) {
        throw new AppError(404, 'LOCATION_NOT_FOUND', 'Location not found');
      }

      // The baseline is always computed from 1991-2020, so those years are loaded even when
      // the caller asks for a shorter range. That keeps the baseline equal to /summary.
      const [datasets, months, retrieval] = await Promise.all([
        repository.listDatasets(),
        repository.monthlyObservationsForVariable(
          query.locationId,
          query.variable,
          Math.min(from, BASELINE_START_YEAR),
          Math.max(to, BASELINE_END_YEAR)
        ),
        repository.retrievalInfo(query.locationId),
      ]);

      return buildTimeseries({
        location,
        variable: query.variable,
        granularity: query.granularity,
        from,
        to,
        months,
        dataset: datasets.find(d => d.variable === query.variable),
        retrieval: retrieval.get(query.variable),
      });
    },
  };
}
