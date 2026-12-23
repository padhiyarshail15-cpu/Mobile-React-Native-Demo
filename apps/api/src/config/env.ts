import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  DATABASE_URL: z
    .string()
    .min(1, 'is required (Supabase session pooler URL)')
    .refine(value => /^postgres(ql)?:\/\//.test(value), {
      message: 'must start with postgres:// or postgresql://',
    }),
  // Ask Climate AI. All optional, so the climate endpoints run without them.
  ANTHROPIC_API_KEY: z.string().optional(),
  ASSISTANT_MODEL: z.string().optional(),
  // The off switch: false turns Ask AI off without changing code.
  ASSISTANT_ENABLED: z
    .enum(['true', 'false'], { error: 'must be true or false' })
    .default('true')
    .transform(value => value === 'true'),
  // Signs device tokens and hashes device ids. Without it Ask AI is off. Make one with: openssl rand -hex 32
  ASSISTANT_DEVICE_SECRET: z
    .string()
    .min(32, 'must be at least 32 characters')
    .optional(),
  // Questions per device in any 24 hours.
  ASSISTANT_DAILY_LIMIT: z.coerce.number().int().min(1).default(10),
  ASSISTANT_MAX_QUESTION_CHARS: z.coerce
    .number()
    .int()
    .min(20)
    .max(1000)
    .default(200),
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform(value =>
      value
        .split(',')
        .map(origin => origin.trim())
        .filter(Boolean)
    ),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues
      .map(issue => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return result.data;
}
