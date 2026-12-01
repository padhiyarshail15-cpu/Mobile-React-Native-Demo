import { apiGet } from '~/api/httpClient';

import type {
  ClimateIndicators,
  ClimateSummary,
  ClimateTimeseries,
  TimeseriesParams,
} from './types';

export async function getClimateSummary(
  locationId: number,
  signal?: AbortSignal
): Promise<ClimateSummary> {
  const { data } = await apiGet<ClimateSummary>('/climate/summary', {
    params: { locationId },
    signal,
  });
  return data;
}

export async function getClimateIndicators(
  locationId: number,
  signal?: AbortSignal
): Promise<ClimateIndicators> {
  const { data } = await apiGet<ClimateIndicators>('/climate/indicators', {
    params: { locationId },
    signal,
  });
  return data;
}

export async function getClimateTimeseries(
  params: TimeseriesParams,
  signal?: AbortSignal
): Promise<ClimateTimeseries> {
  const { data } = await apiGet<ClimateTimeseries>('/climate/timeseries', {
    params: {
      locationId: params.locationId,
      variable: params.variable,
      granularity: params.granularity,
      from: params.from,
      to: params.to,
    },
    signal,
  });
  return data;
}
