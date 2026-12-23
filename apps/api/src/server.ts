import { createApp } from './app';
import { parseEnv } from './config/env';
import { createLogger } from './config/logger';
import { createPool } from './database/pool';
import { createAssistantRepository } from './modules/assistant/assistant.repository';
import type { AssistantAvailability } from './modules/assistant/assistant.routes';
import { createAssistantService } from './modules/assistant/assistant.service';
import { createClimateAnalysisRepository } from './modules/climate-analysis/climate-analysis.repository';
import { createClimateAnalysisService } from './modules/climate-analysis/climate-analysis.service';
import { createLocationsRepository } from './modules/locations/locations.repository';
import { createLocationsService } from './modules/locations/locations.service';
import { createAnthropicClient } from './providers/anthropic/client';

// Composition root: the one place where real dependencies are created and connected.
const env = parseEnv();
const logger = createLogger(env.LOG_LEVEL);
const pool = createPool(env.DATABASE_URL, logger);
const locations = createLocationsService(createLocationsRepository(pool));
const climate = createClimateAnalysisService(
  createClimateAnalysisRepository(pool)
);
const anthropic = createAnthropicClient(env.ANTHROPIC_API_KEY, env.NODE_ENV);
let assistant: AssistantAvailability = { kind: 'not_configured' };
if (!env.ASSISTANT_ENABLED) {
  assistant = { kind: 'disabled' };
} else if (anthropic && env.ASSISTANT_DEVICE_SECRET) {
  const service = createAssistantService({
    client: anthropic,
    model: env.ASSISTANT_MODEL || 'claude-haiku-5-5',
    repository: createAssistantRepository(pool),
    limits: {
      dailyLimit: env.ASSISTANT_DAILY_LIMIT,
      maxQuestionLength: env.ASSISTANT_MAX_QUESTION_CHARS,
      deviceSecret: env.ASSISTANT_DEVICE_SECRET,
    },
    locations,
    climate,
    logger,
  });
  assistant = { kind: 'ready', service };
  // Old usage rows and questions left pending; a failure here must not stop the server.
  service.cleanUp().catch((err: unknown) => {
    logger.warn({ err }, 'Assistant clean-up failed');
  });
} else {
  logger.warn(
    'Ask AI is off: set ASSISTANT_DEVICE_SECRET (and ANTHROPIC_API_KEY in production)'
  );
}
const app = createApp({
  corsOrigins: env.CORS_ORIGINS,
  logger,
  locations,
  climate,
  assistant,
});
// Render puts one proxy in front of the app. Without this, every user shares one IP
// address and therefore one IP limit and one device-per-IP count.
if (env.NODE_ENV === 'production') app.set('trust proxy', 1);

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, nodeEnv: env.NODE_ENV }, 'API listening');
});

function shutdown(signal: NodeJS.Signals): void {
  logger.info({ signal }, 'Shutting down');
  server.close(() => {
    // Close database connections after in-flight requests have finished.
    pool.end().finally(() => process.exit(0));
  });
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
