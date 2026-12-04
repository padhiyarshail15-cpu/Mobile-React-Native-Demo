import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '~/api/queryKeys';

import { getClimateWarming } from './warmingService';

// `locationId: null` means "nothing chosen": the query stays off instead of asking the API.
export function useWarmingQuery(locationId: number | null) {
  return useQuery({
    queryKey: queryKeys.climate.warming(locationId ?? 0),
    queryFn: ({ signal }) => getClimateWarming(locationId as number, signal),
    enabled: locationId !== null,
  });
}
