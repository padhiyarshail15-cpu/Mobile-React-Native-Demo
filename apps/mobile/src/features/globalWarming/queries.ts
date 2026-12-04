import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '~/api/queryKeys';

import { getGlobalWarming } from './globalWarmingService';

// GISS publishes once a month and the server caches for an hour, so an hour here is plenty.
const ONE_HOUR_MS = 60 * 60 * 1000;

export function useGlobalWarmingQuery() {
  return useQuery({
    queryKey: queryKeys.climate.globalWarming(),
    queryFn: ({ signal }) => getGlobalWarming(signal),
    staleTime: ONE_HOUR_MS,
  });
}
