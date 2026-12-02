import { BASELINE_LABEL, DISPLAY_UNITS, analyseVariable } from './analysis';
import type { MapMarker, MapMarkers, MarkerPlace } from './map-markers.types';

// Pure: every place's stored temperatures in, one marker per place with a usable year out.
// It uses the same analysis as /summary, so a marker agrees with that place's Home number.
export function buildMapMarkers(
  places: MarkerPlace[],
  resolution: string | null
): MapMarkers {
  const markers: MapMarker[] = [];

  for (const { location, months } of places) {
    const analysis = analyseVariable('temperature', months);
    const year = analysis.available ? analysis.lastCompleteYear : undefined;
    if (!year) {
      continue;
    }
    markers.push({
      id: location.id,
      name: location.name,
      level: location.level,
      lat: location.lat,
      lon: location.lon,
      year: year.year,
      value: year.value,
      anomaly: year.anomaly,
      representativeNote: location.representativeNote,
    });
  }

  return {
    variable: 'temperature',
    unit: DISPLAY_UNITS.temperature,
    baseline: { period: BASELINE_LABEL },
    resolution,
    markers,
  };
}
