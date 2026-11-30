import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Location } from './types';

interface SavedState {
  saved: Location[];
  // Saves the place, or removes it when it is already saved (the heart button).
  toggle: (location: Location) => void;
}

// Client state only: the places the user bookmarked, on this device. There are no accounts.
// The whole Location is stored so a saved place can be selected again without another request.
export const useSavedStore = create<SavedState>()(
  persist(
    set => ({
      saved: [],
      toggle: location =>
        set(state =>
          state.saved.some(item => item.id === location.id)
            ? { saved: state.saved.filter(item => item.id !== location.id) }
            : { saved: [location, ...state.saved] }
        ),
    }),
    {
      name: 'climatelens.saved-locations',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: state => ({ saved: state.saved }),
    }
  )
);

export function isSaved(saved: Location[], id: number): boolean {
  return saved.some(item => item.id === id);
}
