import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { ChatMessage } from '~/features/assistant/types';

export const MAX_MESSAGES = 50;

interface AssistantState {
  // Oldest first.
  messages: ChatMessage[];
  // Issued by the server once per install; it identifies this device for the daily limit.
  deviceToken: string | null;
  addMessage: (message: ChatMessage) => void;
  clearMessages: () => void;
  setDeviceToken: (token: string | null) => void;
}

type PersistedAssistant = Pick<AssistantState, 'messages' | 'deviceToken'>;

// The chat history lives on this device only; the server stores no conversation.
export const useAssistantStore = create<AssistantState>()(
  persist(
    set => ({
      messages: [],
      deviceToken: null,
      addMessage: message =>
        set(state => ({
          messages: [...state.messages, message].slice(-MAX_MESSAGES),
        })),
      clearMessages: () => set({ messages: [] }),
      setDeviceToken: token => set({ deviceToken: token }),
    }),
    {
      name: 'climatelens.assistant',
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      // Version 1 had only messages: keep them and start without a token.
      migrate: (persisted, version) => {
        const saved = (persisted ?? {}) as Partial<PersistedAssistant>;
        return {
          messages: Array.isArray(saved.messages) ? saved.messages : [],
          deviceToken: version >= 2 ? saved.deviceToken ?? null : null,
        };
      },
      partialize: (state): PersistedAssistant => ({
        messages: state.messages,
        deviceToken: state.deviceToken,
      }),
    }
  )
);
