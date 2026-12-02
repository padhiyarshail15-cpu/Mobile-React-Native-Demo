import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';

import { queryKeys } from '~/api/queryKeys';

import { postCompare } from './comparisonService';
import type { CompareParams } from './types';

// Compare is a POST, but it only reads, so it is a query: cached by its inputs, retried on
// network trouble, and run again only when an input changes. With no params (a place is still
// missing) nothing is sent. The previous answer stays on screen while a new variable or period
// loads, so the chart does not flash a spinner.
export function useCompareQuery(params: CompareParams | null) {
  return useQuery({
    queryKey: params
      ? queryKeys.comparison.compare(params)
      : (['comparison', 'idle'] as const),
    queryFn: params ? ({ signal }) => postCompare(params, signal) : skipToken,
    placeholderData: keepPreviousData,
  });
}
