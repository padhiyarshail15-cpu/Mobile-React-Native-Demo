import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '~/api/queryKeys';

import { getClimateIndicators, getClimateSummary } from './climateService';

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
