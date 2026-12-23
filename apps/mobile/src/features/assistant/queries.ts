import { Platform } from 'react-native';

import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { ApiError } from '~/api/errorMapper';
import { queryKeys } from '~/api/queryKeys';
import NativeDeviceId from '~/specs/NativeDeviceId';
import { useAssistantStore } from '~/store/assistant.store';

import { askAssistant, getQuota, registerDevice } from './assistantService';
import { createMessageId } from './present';
import type {
  AskMeta,
  AskRequest,
  AssistantAnswer,
  RegisterDeviceRequest,
} from './types';

const noDeviceId = () =>
  new ApiError(
    'client',
    'Ask AI could not identify this phone.',
    undefined,
    'DEVICE_ID_UNAVAILABLE'
  );

// The phone's own id (native module DeviceId), which survives reinstalling the app.
async function readDevice(): Promise<RegisterDeviceRequest> {
  if (!NativeDeviceId) throw noDeviceId();
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') throw noDeviceId();
  try {
    return {
      platform: Platform.OS,
      deviceId: await NativeDeviceId.getDeviceId(),
    };
  } catch (error) {
    // The native reason (e.g. "Keychain read failed (-25308)") is for debugging; the user sees noDeviceId().
    console.warn('DeviceId failed', error);
    throw noDeviceId();
  }
}

// The saved token, or one from the server for this phone, saved for next time.
async function deviceToken(): Promise<string> {
  const { deviceToken: saved, setDeviceToken } = useAssistantStore.getState();
  if (saved !== null) return saved;
  const token = await registerDevice(await readDevice());
  setDeviceToken(token);
  return token;
}

// How many questions this device has left. Nothing is asked before the device has a token.
export function useAssistantQuotaQuery(token: string | null) {
  return useQuery({
    queryKey: queryKeys.assistant.quota(token ?? ''),
    queryFn:
      token === null ? skipToken : ({ signal }) => getQuota(token, signal),
  });
}

// A mutation: each question costs money and gets its own answer, so nothing is cached or retried.
export function useAskAssistantMutation() {
  const queryClient = useQueryClient();
  const addMessage = useAssistantStore(store => store.addMessage);

  return useMutation<
    { answer: AssistantAnswer; meta: AskMeta },
    ApiError,
    AskRequest
  >({
    mutationFn: async body => {
      try {
        return await askAssistant(body, await deviceToken());
      } catch (error) {
        // The server no longer knows this token (its secret changed, say): register again, once.
        // The same phone id gives the same device, so this does not reset the count.
        if (
          error instanceof ApiError &&
          error.code === 'DEVICE_TOKEN_INVALID'
        ) {
          useAssistantStore.getState().setDeviceToken(null);
          return askAssistant(body, await deviceToken());
        }
        throw error;
      }
    },
    // Here and not in the screen, so the answer is kept even if the screen has gone.
    onSuccess: ({ answer }) => {
      addMessage({ id: createMessageId(), role: 'assistant', ...answer });
    },
    // Asked, refused or failed: the count may have changed either way.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.assistant.all }),
  });
}
