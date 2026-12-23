// Mirrors apps/api/src/modules/assistant/assistant.types.ts, assistant.schemas.ts and quota.ts.
export interface Citation {
  id: string;
  kind: 'data' | 'impact';
  title: string;
  sourceName: string;
  sourceUrl: string;
}

export interface AssistantAnswer {
  answer: string;
  citations: Citation[];
  limitations: string[];
  sufficientEvidence: boolean;
  followUps: string[];
}

// GET /assistant/quota, and meta.quota of POST /assistant/ask.
export interface AssistantQuota {
  limit: number;
  used: number;
  remaining: number;
  // When one more question becomes available (ISO time); null when none is used.
  resetsAt: string | null;
  maxQuestionLength: number;
}

export interface AskMeta {
  model: string;
  quota: AssistantQuota;
}

export interface AskTurn {
  role: 'user' | 'assistant';
  text: string;
}

// Body of POST /assistant/device (apps/api/src/modules/assistant/assistant.schemas.ts).
// deviceId stays the same across reinstalls: a Keychain UUID on iOS, ANDROID_ID on Android.
export interface RegisterDeviceRequest {
  platform: 'ios' | 'android';
  deviceId: string;
}

export interface AskRequest {
  question: string;
  locationId?: number;
  history?: AskTurn[];
}

// One bubble in the chat, kept on this device only.
export type ChatMessage =
  | { id: string; role: 'user'; text: string }
  | ({ id: string; role: 'assistant' } & AssistantAnswer);
