import type { HistoryParams, TimeseriesParams } from '~/features/climate/types';
import type { Coordinates, LocationLevel } from '~/features/locations/types';

export interface LocationSearchFilters {
  q?: string;
  type?: LocationLevel;
}

// One factory for every query key, so a key is never typed by hand twice.
// Put every input that changes the result into the key.
export const queryKeys = {
  locations: {
    all: ['locations'] as const,
    search: (filters: LocationSearchFilters) =>
      ['locations', 'search', filters] as const,
    popular: () => ['locations', 'popular'] as const,
    nearest: (coords: Coordinates) => ['locations', 'nearest', coords] as const,
  },
  climate: {
    summary: (locationId: number) =>
      ['climate', 'summary', locationId] as const,
    indicators: (locationId: number) =>
      ['climate', 'indicators', locationId] as const,
    timeseries: (params: TimeseriesParams) =>
      ['climate', 'timeseries', params] as const,
    warming: (locationId: number) =>
      ['climate', 'warming', locationId] as const,
    history: (params: HistoryParams) => ['climate', 'history', params] as const,
    globalWarming: () => ['climate', 'global-warming'] as const,
  },
  assistant: {
    all: ['assistant'] as const,
    // The token decides whose quota it is.
    quota: (deviceToken: string) =>
      ['assistant', 'quota', deviceToken] as const,
  },
  map: {
    markers: () => ['map', 'markers'] as const,
  },
};
