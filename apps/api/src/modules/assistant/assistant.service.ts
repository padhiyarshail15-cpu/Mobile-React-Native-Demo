import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';

import { AppError } from '../../middleware/AppError';

import type {
  AssistantRepository,
  FinishedStatus,
  TokenUsage,
} from './assistant.repository';
import {
  modelAnswerSchema,
  type AskBody,
  type RegisterBody,
} from './assistant.schemas';
import { createAssistantTools, type ToolDependencies } from './assistant.tools';
import type { AssistantAnswer } from './assistant.types';
import { checkAnswer } from './citations';
import {
  hashHardwareId,
  issueToken,
  newDeviceId,
  verifyToken,
} from './deviceToken';
import { SYSTEM_PROMPT } from './prompt';
import { computeQuota, type AssistantQuota } from './quota';
import { createSourceRegistry } from './sources';

// Three rounds of tool calls, then the answer.
const MAX_ITERATIONS = 4;
const TIMEOUT_MS = 25_000;
// The answer is at most 120 words; adaptive thinking at low effort shares this budget.
const MAX_TOKENS = 1500;

export interface AssistantLimits {
  // Counted questions per device in any 24 hours.
  dailyLimit: number;
  maxQuestionLength: number;
  // Signs device tokens. At least 32 characters.
  deviceSecret: string;
}

export interface AskResult {
  answer: AssistantAnswer;
  quota: AssistantQuota;
}

export interface AssistantService {
  model: string;
  maxQuestionLength: number;
  // Returns a token for this phone: the same device after a reinstall.
  registerDevice(body: RegisterBody): Promise<string>;
  // Returns the device id, or throws 401.
  verifyDevice(token: unknown): Promise<string>;
  quota(deviceId: string): Promise<AssistantQuota>;
  ask(deviceId: string, body: AskBody): Promise<AskResult>;
  cleanUp(): Promise<void>;
}

export interface AssistantDependencies extends ToolDependencies {
  client: Anthropic;
  model: string;
  repository: AssistantRepository;
  limits: AssistantLimits;
}

// 500 and not 503: the app reads 503 as "the server is waking up".
const unavailable = () =>
  new AppError(
    500,
    'ASSISTANT_UNAVAILABLE',
    'The assistant could not answer right now'
  );

const invalidDevice = () =>
  new AppError(
    401,
    'DEVICE_TOKEN_INVALID',
    'This device is not registered for Ask AI'
  );

function toMessages({
  question,
  locationId,
  history,
}: AskBody): Anthropic.Beta.BetaMessageParam[] {
  // A conversation has to start with the user.
  const firstUser = history.findIndex(turn => turn.role === 'user');
  const turns = firstUser === -1 ? [] : history.slice(firstUser);
  const place =
    locationId === undefined ? '' : `\n\n(Selected place id: ${locationId})`;

  return [
    ...turns.map(turn => ({ role: turn.role, content: turn.text })),
    { role: 'user', content: `${question}${place}` },
  ];
}

export function createAssistantService({
  client,
  model,
  repository,
  limits,
  ...dependencies
}: AssistantDependencies): AssistantService {
  const { logger } = dependencies;
  const { schema } = betaZodOutputFormat(modelAnswerSchema);

  async function run(body: AskBody) {
    const sources = createSourceRegistry();
    const runner = client.beta.messages.toolRunner(
      {
        model,
        max_tokens: MAX_TOKENS,
        max_iterations: MAX_ITERATIONS,
        system: SYSTEM_PROMPT,
        // The runner would otherwise keep the conversation on the API side.
        thread: false,
        cache_control: { type: 'ephemeral' },
        output_config: {
          effort: 'low',
          format: { type: 'json_schema', schema },
        },
        tools: createAssistantTools(dependencies, sources),
        messages: toMessages(body),
      },
      { signal: AbortSignal.timeout(TIMEOUT_MS) }
    );

    let last: Anthropic.Beta.BetaMessage | undefined;
    const usage = { input: 0, output: 0, cacheRead: 0, requests: 0 };
    for await (const message of runner) {
      last = message;
      usage.requests += 1;
      usage.input += message.usage.input_tokens;
      usage.output += message.usage.output_tokens;
      usage.cacheRead += message.usage.cache_read_input_tokens ?? 0;
    }
    // Token counts only: questions are never logged.
    logger.info({ model, usage }, 'Assistant request');
    return { last, sources, usage };
  }

  // Asks Claude and returns the checked answer, or a status and an error to throw.
  async function answer(
    body: AskBody
  ): Promise<
    | { status: 'answered'; answer: AssistantAnswer; usage: TokenUsage }
    | { status: FinishedStatus; error: AppError; usage: TokenUsage | null }
  > {
    let result: Awaited<ReturnType<typeof run>>;
    try {
      result = await run(body);
    } catch (error) {
      logger.error(
        {
          status:
            error instanceof Anthropic.APIError ? error.status : undefined,
          name: error instanceof Error ? error.name : undefined,
        },
        'Assistant request failed'
      );
      return { status: 'failed', error: unavailable(), usage: null };
    }

    const { last, sources, usage } = result;
    if (last?.stop_reason === 'refusal') {
      const error = new AppError(
        422,
        'QUESTION_DECLINED',
        'I cannot help with that question'
      );
      return { status: 'declined', error, usage };
    }
    if (last?.stop_reason !== 'end_turn') {
      logger.warn({ stopReason: last?.stop_reason }, 'Assistant unfinished');
      return { status: 'failed', error: unavailable(), usage };
    }

    const text = last.content
      .map(block => (block.type === 'text' ? block.text : ''))
      .join('');
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      return { status: 'failed', error: unavailable(), usage };
    }
    const parsed = modelAnswerSchema.safeParse(json);
    if (!parsed.success) {
      return { status: 'failed', error: unavailable(), usage };
    }
    return {
      status: 'answered',
      answer: checkAnswer(parsed.data, sources, body.question),
      usage,
    };
  }

  async function quota(deviceId: string): Promise<AssistantQuota> {
    return computeQuota(
      await repository.countedTimes(deviceId),
      limits.dailyLimit,
      limits.maxQuestionLength
    );
  }

  return {
    model,
    maxQuestionLength: limits.maxQuestionLength,
    quota,

    async registerDevice({ platform, deviceId: hardwareId }) {
      const hardwareHash = hashHardwareId(
        limits.deviceSecret,
        platform,
        hardwareId
      );
      const id = await repository.findOrCreateDevice(
        newDeviceId(),
        platform,
        hardwareHash
      );
      return issueToken(limits.deviceSecret, id);
    },

    async verifyDevice(token) {
      const deviceId = verifyToken(limits.deviceSecret, token);
      // A signed id that is not in the database (it was deleted, say) is refused too.
      if (deviceId === null || !(await repository.deviceExists(deviceId))) {
        throw invalidDevice();
      }
      return deviceId;
    },

    async ask(deviceId, body) {
      // 1. One question at a time, and at most dailyLimit in any 24 hours.
      const reservation = await repository.reserve(deviceId, limits.dailyLimit);
      if (!reservation.ok) {
        throw reservation.reason === 'busy'
          ? new AppError(
              409,
              'QUESTION_IN_PROGRESS',
              'Your last question is still being answered. Wait a moment and try again.'
            )
          : new AppError(
              429,
              'DAILY_LIMIT_REACHED',
              `You have used your ${limits.dailyLimit} questions for today.`
            );
      }

      // 2. Ask Claude, and record how it went. A failure is not counted against the device.
      const result = await answer(body);
      await repository
        .finish(reservation.requestId, result.status, result.usage)
        .catch((error: unknown) => {
          logger.error({ err: error }, 'Could not record an assistant request');
        });
      if (result.status !== 'answered' || !('answer' in result)) {
        throw 'error' in result ? result.error : unavailable();
      }
      return { answer: result.answer, quota: await quota(deviceId) };
    },

    cleanUp: () => repository.cleanUp(),
  };
}
