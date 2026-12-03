import { z } from 'zod';

import {
  NASA_POWER_START_YEAR,
  NASA_POWER_VARIABLES,
  type ClimateVariable,
} from '../../providers/nasa-power/datasets';

import { COMPARE_VARIABLES } from './compare.types';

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

// The body of POST /climate/compare. Years arrive as JSON numbers, not strings.
const yearField = z
  .number({ error: 'must be a four-digit year' })
  .int('must be a whole number')
  .min(NASA_POWER_START_YEAR, `must be ${NASA_POWER_START_YEAR} or later`)
  .max(MAX_QUERY_YEAR, `must be ${MAX_QUERY_YEAR} or earlier`);

export const compareBodySchema = z
  .object({
    locationIds: z
      .array(
        z
          .number({ error: 'must be a positive whole number' })
          .int('must be a positive whole number')
          .positive('must be a positive whole number'),
        { error: 'must be a list of two location ids' }
      )
      .length(2, 'must contain exactly two location ids'),
    variable: z.enum(COMPARE_VARIABLES, {
      error: `must be one of ${COMPARE_VARIABLES.join(', ')}`,
    }),
    from: yearField.optional(),
    to: yearField.optional(),
  })
  .refine(body => body.locationIds[0] !== body.locationIds[1], {
    path: ['locationIds'],
    error: 'must be two different places',
  });

export type CompareBody = z.output<typeof compareBodySchema>;
