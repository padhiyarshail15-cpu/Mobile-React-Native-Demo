import { z } from 'zod';

// The trust boundary for NASA's data: everything the normaliser relies on is checked here, once.
// Unknown extra fields (title, times, messages ...) are allowed and ignored.
const series = z.record(z.string(), z.number());

export const powerMonthlyResponseSchema = z.object({
  // [longitude, latitude, elevation of the grid cell in metres]: LONGITUDE FIRST.
  geometry: z.object({
    coordinates: z.tuple([z.number(), z.number(), z.number()]),
  }),
  properties: z.object({
    parameter: z.record(z.string(), series),
  }),
  header: z.object({
    api: z.object({ version: z.string() }),
    sources: z.array(z.string()),
    fill_value: z.number(),
    start: z.string(),
    end: z.string(),
  }),
  parameters: z.record(
    z.string(),
    z.object({ units: z.string(), longname: z.string() })
  ),
});

export type PowerMonthlyResponse = z.infer<typeof powerMonthlyResponseSchema>;
