import { z } from 'zod';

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
