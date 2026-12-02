import { apiPost } from '~/api/httpClient';

import type { ClimateComparison, CompareParams } from './types';

export async function postCompare(
  params: CompareParams,
  signal?: AbortSignal
): Promise<ClimateComparison> {
  const { data } = await apiPost<ClimateComparison>(
    '/climate/compare',
    {
      locationIds: params.locationIds,
      variable: params.variable,
      from: params.from,
      to: params.to,
    },
    { signal }
  );
  return data;
}
