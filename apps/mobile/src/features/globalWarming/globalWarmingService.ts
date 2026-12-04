import { apiGet } from '~/api/httpClient';

import type { GlobalWarming } from './types';

export async function getGlobalWarming(
  signal?: AbortSignal
): Promise<GlobalWarming> {
  const { data } = await apiGet<GlobalWarming>('/climate/global-warming', {
    signal,
  });
  return data;
}
