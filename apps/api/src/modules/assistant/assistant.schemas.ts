import { z } from 'zod';

export const DEFAULT_MAX_QUESTION_LENGTH = 200;
export const MAX_HISTORY_TURNS = 4;
// Past answers are cut to this before the app sends them back.
export const MAX_TURN_LENGTH = 600;

// Control characters, zero-width spaces and direction marks become spaces; runs of spaces become one.
export function cleanText(value: string): string {
  return value
    .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const cleaned = z.string({ error: 'is required' }).transform(cleanText);

// The body of POST /assistant/ask. The server keeps no conversation, so the app sends the last few turns.
// The question limit comes from env (ASSISTANT_MAX_QUESTION_CHARS), so it can be raised without code changes.
export function askBodySchema(maxQuestionLength: number) {
  return z.object({
    question: cleaned.pipe(
      z
        .string()
        .min(3, 'must be at least 3 characters')
        .max(
          maxQuestionLength,
          `must be at most ${maxQuestionLength} characters`
        )
    ),
    locationId: z
      .number({ error: 'must be a positive whole number' })
      .int('must be a positive whole number')
      .positive('must be a positive whole number')
      .optional(),
    history: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant'], {
            error: 'must be user or assistant',
          }),
          text: cleaned.pipe(z.string().min(1).max(MAX_TURN_LENGTH)),
        })
      )
      .max(MAX_HISTORY_TURNS, `must have at most ${MAX_HISTORY_TURNS} turns`)
      .default([]),
  });
}

export type AskBody = z.output<ReturnType<typeof askBodySchema>>;

const IOS_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ANDROID_ID = /^[0-9a-f]{16}$/i;

// The body of POST /assistant/device: the id the phone keeps across reinstalls.
// iOS: a UUID the app saves in the Keychain. Android: ANDROID_ID (16 hex characters).
export const registerBodySchema = z.discriminatedUnion(
  'platform',
  [
    z.object({
      platform: z.literal('ios'),
      deviceId: z.string().regex(IOS_ID, 'must be a UUID'),
    }),
    z.object({
      platform: z.literal('android'),
      deviceId: z.string().regex(ANDROID_ID, 'must be 16 hex characters'),
    }),
  ],
  { error: 'platform must be ios or android' }
);

export type RegisterBody = z.output<typeof registerBodySchema>;

// What the model must return. citations.ts turns citationIds into real citations.
export const modelAnswerSchema = z.object({
  answer: z.string(),
  citationIds: z.array(z.string()),
  limitations: z.array(z.string()),
  sufficientEvidence: z.boolean(),
  followUps: z.array(z.string()),
});

export type ModelAnswer = z.output<typeof modelAnswerSchema>;
