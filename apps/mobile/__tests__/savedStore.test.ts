import AsyncStorage from '@react-native-async-storage/async-storage';
import { waitFor } from '@testing-library/react-native';

import { isSaved, useSavedStore } from '../src/features/locations/savedStore';
import type { Location } from '../src/features/locations/types';

const place = (id: number, name = `Place ${id}`): Location => ({
  id,
  name,
  level: 'city',
  countryCode: 'IN',
  admin1: 'Gujarat',
  lat: 23,
  lon: 72,
  region: 'West India',
  isPopular: false,
  representativeNote: null,
  coordinateSource: 'Seed data',
});

describe('saved places store', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useSavedStore.setState({ saved: [] });
  });

  it('saves a place, newest first', () => {
    useSavedStore.getState().toggle(place(1));
    useSavedStore.getState().toggle(place(2));

    expect(useSavedStore.getState().saved.map(item => item.id)).toEqual([2, 1]);
  });

  it('removes a place that is already saved', () => {
    useSavedStore.getState().toggle(place(1));
    useSavedStore.getState().toggle(place(2));

    useSavedStore.getState().toggle(place(1));

    expect(useSavedStore.getState().saved.map(item => item.id)).toEqual([2]);
  });

  it('never stores the same place twice', () => {
    useSavedStore.getState().toggle(place(1));
    useSavedStore.getState().toggle(place(1));
    useSavedStore.getState().toggle(place(1));

    expect(useSavedStore.getState().saved).toHaveLength(1);
  });

  it('tells whether a place is saved', () => {
    useSavedStore.getState().toggle(place(1));

    expect(isSaved(useSavedStore.getState().saved, 1)).toBe(true);
    expect(isSaved(useSavedStore.getState().saved, 2)).toBe(false);
  });

  it('writes only the data to device storage, not the functions', async () => {
    useSavedStore.getState().toggle(place(1, 'Ahmedabad'));

    await waitFor(async () =>
      expect(
        await AsyncStorage.getItem('climatelens.saved-locations')
      ).not.toBeNull()
    );
    const raw = await AsyncStorage.getItem('climatelens.saved-locations');
    const stored = JSON.parse(raw as string);

    expect(stored.version).toBe(1);
    expect(Object.keys(stored.state)).toEqual(['saved']);
    expect(stored.state.saved[0].name).toBe('Ahmedabad');
  });
});
