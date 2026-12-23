export const QUOTA_WINDOW_MS = 24 * 60 * 60 * 1000;

export interface AssistantQuota {
  limit: number;
  used: number;
  remaining: number;
  // When the oldest counted question leaves the 24-hour window. null when nothing is counted.
  resetsAt: string | null;
  maxQuestionLength: number;
}

// counted: when each counted question in the last 24 hours was asked.
export function computeQuota(
  counted: Date[],
  limit: number,
  maxQuestionLength: number
): AssistantQuota {
  const oldest = counted.reduce<Date | null>(
    (first, time) => (first === null || time < first ? time : first),
    null
  );
  return {
    limit,
    used: counted.length,
    remaining: Math.max(0, limit - counted.length),
    resetsAt:
      oldest === null
        ? null
        : new Date(oldest.getTime() + QUOTA_WINDOW_MS).toISOString(),
    maxQuestionLength,
  };
}
