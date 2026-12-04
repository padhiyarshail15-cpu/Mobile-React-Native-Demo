import { apiGet } from '~/api/httpClient';

import type { ClimateWarming } from './types';

export async function getClimateWarming(
  locationId: number,
  signal?: AbortSignal
): Promise<ClimateWarming> {
  const { data } = await apiGet<ClimateWarming>('/climate/warming', {
    params: { locationId },
    signal,
  });
  return data;
}
