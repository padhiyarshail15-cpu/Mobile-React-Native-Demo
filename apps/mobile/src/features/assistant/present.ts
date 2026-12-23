import type { ApiError } from '~/api/errorMapper';
import type { WarmingDisplay } from '~/features/warming/present';

import type { AskTurn, AssistantQuota, ChatMessage } from './types';

// Used until the server has said what its limit is (GET /assistant/quota).
export const DEFAULT_MAX_QUESTION_LENGTH = 200;
// The same limits as the API (assistant.schemas.ts).
const MAX_HISTORY_TURNS = 4;
const MAX_TURN_LENGTH = 600;

export function createMessageId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function dailyLifeQuestion(place: string, change: string): string {
  return `What does ${change} mean for daily life in ${place}?`;
}

export function suggestedQuestions(
  place: string | null,
  warming: WarmingDisplay | null
): string[] {
  const survival = 'Could climate change wipe out humans?';
  if (place === null) {
    return ['How much has the world warmed?', survival];
  }
  return [
    warming
      ? dailyLifeQuestion(place, warming.change)
      : `How does warming affect daily life in ${place}?`,
    `Is ${place} warming faster than the world?`,
    survival,
  ];
}

// Only the last few turns go back to the server, and long answers are cut, to keep each question cheap.
export function toHistory(messages: ChatMessage[]): AskTurn[] {
  return messages.slice(-MAX_HISTORY_TURNS).map(message => ({
    role: message.role,
    text: (message.role === 'user' ? message.text : message.answer).slice(
      0,
      MAX_TURN_LENGTH
    ),
  }));
}

// "7 of 10 questions left today".
export function quotaText(quota: AssistantQuota): string {
  const noun = quota.limit === 1 ? 'question' : 'questions';
  return `${quota.remaining} of ${quota.limit} ${noun} left today`;
}

const twoDigits = (value: number) => String(value).padStart(2, '0');

// "More questions at 14:05", or "… tomorrow at 09:30", in the phone's own time zone.
export function resetText(resetsAt: string | null, now = new Date()): string {
  if (resetsAt === null) return 'More questions soon.';
  const time = new Date(resetsAt);
  const clock = `${twoDigits(time.getHours())}:${twoDigits(time.getMinutes())}`;
  const sameDay = time.toDateString() === now.toDateString();
  return `More questions ${sameDay ? '' : 'tomorrow '}at ${clock}.`;
}

export function askErrorMessage(error: ApiError): string {
  switch (error.code) {
    case 'ASSISTANT_NOT_CONFIGURED':
      return 'The assistant is not set up on this server yet.';
    case 'ASSISTANT_DISABLED':
      return 'Ask AI is turned off for now.';
    default:
      // 4xx messages are written for users by our API (daily limit, one at a time, …).
      return error.message;
  }
}

export function canRetryAsk(error: ApiError): boolean {
  // DEVICE_ID_UNAVAILABLE: often passes later (iOS refuses the Keychain until the phone is first unlocked).
  if (
    error.code === 'QUESTION_IN_PROGRESS' ||
    error.code === 'DEVICE_ID_UNAVAILABLE'
  ) {
    return true;
  }
  return (
    error.retryable &&
    error.code !== 'ASSISTANT_NOT_CONFIGURED' &&
    error.code !== 'ASSISTANT_DISABLED'
  );
}
