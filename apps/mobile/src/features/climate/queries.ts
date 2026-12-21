import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { queryKeys } from '~/api/queryKeys';

import {
  getClimateHistory,
  getClimateIndicators,
  getClimateSummary,
  getClimateTimeseries,
} from './climateService';
import type { HistoryParams, TimeseriesParams } from './types';

// The location id is in the key, so each place has its own cache entry.
// `locationId: null` means "nothing chosen": the query stays off instead of asking the API.
export function useClimateSummaryQuery(locationId: number | null) {
  return useQuery({
    queryKey: queryKeys.climate.summary(locationId ?? 0),
    queryFn: ({ signal }) => getClimateSummary(locationId as number, signal),
    enabled: locationId !== null,
  });
}

export function useClimateIndicatorsQuery(locationId: number) {
  return useQuery({
    queryKey: queryKeys.climate.indicators(locationId),
    queryFn: ({ signal }) => getClimateIndicators(locationId, signal),
  });
}

// Keeps the previous series on screen while a new variable, range or granularity loads,
// so a period chip does not flash a spinner.
export function useTimeseriesQuery(params: TimeseriesParams) {
  return useQuery({
    queryKey: queryKeys.climate.timeseries(params),
    queryFn: ({ signal }) => getClimateTimeseries(params, signal),
    placeholderData: keepPreviousData,
  });
}

// The 1951–1980 comparison for a range of whole years. The years are in the key, so each range is cached on its own.
export function useClimateHistoryQuery(params: HistoryParams) {
  return useQuery({
    queryKey: queryKeys.climate.history(params),
    queryFn: ({ signal }) => getClimateHistory(params, signal),
    placeholderData: keepPreviousData,
  });
}
