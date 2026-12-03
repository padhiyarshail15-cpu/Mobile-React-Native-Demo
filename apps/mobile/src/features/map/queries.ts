import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '~/api/queryKeys';

import { getMapMarkers } from './mapService';

// The server keeps this list for an hour and the stored data only changes when the monthly ingest
// runs, so the app may reuse it for the same hour instead of asking each time the map opens.
const MARKERS_STALE_MS = 60 * 60 * 1000;

export function useMapMarkersQuery() {
  return useQuery({
    queryKey: queryKeys.map.markers(),
    queryFn: ({ signal }) => getMapMarkers(signal),
    staleTime: MARKERS_STALE_MS,
  });
}
