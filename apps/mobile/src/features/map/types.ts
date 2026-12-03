import type { LocationLevel } from '~/features/locations/types';

// Mirrors GET /climate/map-markers (apps/api/src/modules/climate-analysis/map-markers.types.ts).
// The server works out every number; the app only colours and places them.

export interface MapMarker {
  id: number;
  name: string;
  level: LocationLevel;
  lat: number;
  lon: number;
  // The latest year with all 12 months for this place, its mean temperature, and the difference
  // from this place's own 1991-2020 mean.
  year: number;
  value: number;
  anomaly: number;
  // Set for states, districts and countries: the point is one place, not the whole area.
  representativeNote: string | null;
}

export interface MapMarkers {
  variable: 'temperature';
  unit: string;
  baseline: { period: string };
  // The grid cell size each value is averaged over.
  resolution: string | null;
  markers: MapMarker[];
}
