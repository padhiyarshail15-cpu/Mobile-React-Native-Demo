import type { ClimateLocation, MonthValue } from './analysis.types';

// One place on the map. The colour comes from anomaly, the card shows value and year.
export interface MapMarker {
  id: number;
  name: string;
  level: ClimateLocation['level'];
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
  // Places without a complete year or baseline are left out, never drawn as zero.
  markers: MapMarker[];
}

// A place with its stored monthly temperatures, as the repository hands them over.
export interface MarkerPlace {
  location: ClimateLocation;
  months: MonthValue[];
}
