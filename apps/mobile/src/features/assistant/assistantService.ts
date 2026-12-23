import { apiGet, apiPost } from '~/api/httpClient';

import type {
  AskMeta,
  AskRequest,
  AssistantAnswer,
  AssistantQuota,
  RegisterDeviceRequest,
} from './types';

// The server checks this header to count questions per device.
const DEVICE_HEADER = 'X-Device-Token';

// Called when the app has no token. The same phone always gets a token for the same device,
// so reinstalling the app does not reset the daily questions.
export async function registerDevice(
  body: RegisterDeviceRequest,
  signal?: AbortSignal
): Promise<string> {
  const { data } = await apiPost<{ token: string }>('/assistant/device', body, {
    signal,
  });
  return data.token;
}

export async function getQuota(
  deviceToken: string,
  signal?: AbortSignal
): Promise<AssistantQuota> {
  const { data } = await apiGet<AssistantQuota>('/assistant/quota', {
    signal,
    headers: { [DEVICE_HEADER]: deviceToken },
  });
  return data;
}

export async function askAssistant(
  body: AskRequest,
  deviceToken: string,
  signal?: AbortSignal
): Promise<{ answer: AssistantAnswer; meta: AskMeta }> {
  const { data, meta } = await apiPost<AssistantAnswer, AskMeta>(
    '/assistant/ask',
    body,
    { signal, headers: { [DEVICE_HEADER]: deviceToken } }
  );
  return { answer: data, meta };
}
