import { formatAnomaly } from '../climate/format';

import type { MapMarker } from './types';

// One colour step is half a degree. Markers are coloured in steps, not along a smooth ramp, so the
// legend shows exactly the colours a marker can have.
export const ANOMALY_STEP = 0.5;

export interface AnomalyBin {
  // The difference this step is centred on, in °C. A step covers centre ± half a step, and the
  // lower edge belongs to it: 0.25 is in the "+0.5" step, -0.25 is in the "0" step.
  centre: number;
  color: string;
  // Light colours need dark text and dark colours need light text, so the number stays readable.
  textColor: string;
  // The legend label under the swatch.
  label: string;
}

// Blue for cooler than usual, orange to red for warmer, a near-white middle (ColorBrewer RdBu).
// The two ends also cover everything beyond them.
export const ANOMALY_BINS: AnomalyBin[] = [
  { centre: -1.5, color: '#2166AC', textColor: '#FFFFFF', label: '≤ −1.5' },
  { centre: -1, color: '#4393C3', textColor: '#FFFFFF', label: '−1' },
  { centre: -0.5, color: '#92C5DE', textColor: '#111827', label: '−0.5' },
  { centre: 0, color: '#F7F7F7', textColor: '#111827', label: '0' },
  { centre: 0.5, color: '#F4A582', textColor: '#111827', label: '+0.5' },
  { centre: 1, color: '#D6604D', textColor: '#FFFFFF', label: '+1' },
  { centre: 1.5, color: '#B2182B', textColor: '#FFFFFF', label: '≥ +1.5' },
];

const MIDDLE = Math.floor(ANOMALY_BINS.length / 2);

export function anomalyBin(anomaly: number): AnomalyBin {
  const index = Math.round(anomaly / ANOMALY_STEP) + MIDDLE;
  return ANOMALY_BINS[Math.min(Math.max(index, 0), ANOMALY_BINS.length - 1)];
}

// "+0.8", "−0.9", "0.0": the sign comes from the rounded number, so −0.04 never reads "−0.0".
export function markerLabel(anomaly: number): string {
  return formatAnomaly(anomaly, 1, '');
}

// A city is a point on the map. A state, district or country is one representative point for a
// larger area, so it is drawn as a different shape and the legend says so.
export function isAreaPoint(marker: Pick<MapMarker, 'level'>): boolean {
  return marker.level !== 'city';
}

// Areas first, cities last, so a city that sits on top of its state's point (Ahmedabad and
// Gujarat's capital are 25 km apart) is not hidden under it. Ties keep the order given.
export function drawOrder(markers: MapMarker[]): MapMarker[] {
  return [...markers].sort(
    (a, b) => Number(!isAreaPoint(a)) - Number(!isAreaPoint(b))
  );
}

// "2025", or "2024–2025" when places have different latest complete years.
export function markerYears(markers: MapMarker[]): string {
  const years = markers.map(marker => marker.year);
  if (years.length === 0) {
    return '';
  }
  const first = Math.min(...years);
  const last = Math.max(...years);
  return first === last ? String(first) : `${first}–${last}`;
}

export type MapRegion = 'world' | 'india';

export interface Coordinate {
  latitude: number;
  longitude: number;
}

// Roughly the box around India, from the southern tip to Kashmir and from Gujarat to the north-east.
const INDIA_BOX: Coordinate[] = [
  { latitude: 6, longitude: 67 },
  { latitude: 36, longitude: 98 },
];

// The points the camera should fit: every marker for the world view, the box around India for
// the India view.
export function regionCoordinates(
  region: MapRegion,
  markers: MapMarker[]
): Coordinate[] {
  if (region === 'india') {
    return INDIA_BOX;
  }
  return markers.map(marker => ({
    latitude: marker.lat,
    longitude: marker.lon,
  }));
}
