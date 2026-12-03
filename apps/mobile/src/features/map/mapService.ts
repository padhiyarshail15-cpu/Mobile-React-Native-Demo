import { apiGet } from '~/api/httpClient';

import type { MapMarkers } from './types';

export async function getMapMarkers(signal?: AbortSignal): Promise<MapMarkers> {
  const { data } = await apiGet<MapMarkers>('/climate/map-markers', { signal });
  return data;
}
