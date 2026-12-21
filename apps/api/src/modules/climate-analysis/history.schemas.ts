import { z } from 'zod';

import { climateQuerySchema } from './climate-analysis.schemas';

// The History tab can go back to the baseline's first year (1951).
export const HISTORY_QUERY_FIRST_YEAR = 1951;
const MAX_QUERY_YEAR = 2100;

const yearParam = z
  .string({
    error: issue =>
      issue.input === undefined ? 'is required' : 'must be a single value',
  })
  .regex(/^\d{4}$/, 'must be a four-digit year')
  .transform(Number)
  .pipe(
    z
      .number()
      .min(
        HISTORY_QUERY_FIRST_YEAR,
        `must be ${HISTORY_QUERY_FIRST_YEAR} or later`
      )
      .max(MAX_QUERY_YEAR, `must be ${MAX_QUERY_YEAR} or earlier`)
  );

export const historyQuerySchema = climateQuerySchema.extend({
  from: yearParam.optional(),
  to: yearParam.optional(),
});

export type HistoryQuery = z.output<typeof historyQuerySchema>;
