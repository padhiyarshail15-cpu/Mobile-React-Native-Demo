import { z } from 'zod';

import {
  NASA_POWER_START_YEAR,
  NASA_POWER_VARIABLES,
  type ClimateVariable,
} from '../../providers/nasa-power/datasets';

const MAX_QUERY_YEAR = 2100;

// Query-string values arrive as strings. The same id rule as /locations/:locationId.
export const climateQuerySchema = z.object({
  locationId: z
    .string({
      error: issue =>
        issue.input === undefined ? 'is required' : 'must be a single value',
    })
    .regex(/^[1-9]\d{0,14}$/, 'must be a positive whole number')
    .transform(Number),
});

const variableNames = NASA_POWER_VARIABLES.map(item => item.variable) as [
  ClimateVariable,
  ...ClimateVariable[]
];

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
      .min(NASA_POWER_START_YEAR, `must be ${NASA_POWER_START_YEAR} or later`)
      .max(MAX_QUERY_YEAR, `must be ${MAX_QUERY_YEAR} or earlier`)
  );

export const timeseriesQuerySchema = climateQuerySchema.extend({
  variable: z.enum(variableNames, {
    error: `must be one of ${variableNames.join(', ')}`,
  }),
  granularity: z
    .enum(['month', 'year'], { error: 'must be month or year' })
    .default('year'),
  from: yearParam.optional(),
  to: yearParam.optional(),
});

export type TimeseriesQuery = z.output<typeof timeseriesQuerySchema>;
