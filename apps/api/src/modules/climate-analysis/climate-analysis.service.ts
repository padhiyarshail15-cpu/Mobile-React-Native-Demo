import { AppError } from '../../middleware/AppError';

import type { ClimateAnalysisRepository } from './climate-analysis.repository';
import { buildIndicators, toSummary } from './indicators';
import type { ClimateIndicators, ClimateSummary } from './indicators.types';

export interface ClimateAnalysisService {
  indicators(locationId: number): Promise<ClimateIndicators>;
  summary(locationId: number): Promise<ClimateSummary>;
}

export function createClimateAnalysisService(
  repository: ClimateAnalysisRepository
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
  };
}
