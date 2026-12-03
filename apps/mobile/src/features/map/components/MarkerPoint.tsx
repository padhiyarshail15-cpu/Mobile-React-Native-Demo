import { useState } from 'react';

import { View } from 'react-native';

import { Marker } from 'react-native-maps';

import { Text } from '@repo/ui';

import { anomalyBin, isAreaPoint, markerLabel } from '../mapScale';
import type { MapMarker } from '../types';

import { useStyles } from './MarkerPoint.styles';

type MarkerPointProps = {
  marker: MapMarker;
  baseline: string;
  unit: string;
};

// One place on the map: a coloured shape holding its signed difference from usual, so the number
// is readable without relying on colour alone.
export function MarkerPoint({ marker, baseline, unit }: MarkerPointProps) {
  const styles = useStyles();
  const bin = anomalyBin(marker.anomaly);
  const label = markerLabel(marker.anomaly);
  // The map takes a picture of a custom marker. It must keep watching until the content has been
  // laid out once, or the picture is blank; afterwards watching only costs speed.
  const [tracks, setTracks] = useState(true);

  return (
    <Marker
      coordinate={{ latitude: marker.lat, longitude: marker.lon }}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={isAreaPoint(marker) ? 1 : 2}
      tracksViewChanges={tracks}
      accessibilityLabel={`${marker.name}: ${label} ${unit} compared with the ${baseline} average`}>
      <View
        testID={`marker-${marker.id}`}
        onLayout={() => setTracks(false)}
        style={[
          styles.base,
          isAreaPoint(marker) ? styles.area : styles.city,
          { backgroundColor: bin.color },
        ]}>
        <Text
          variant="caption"
          style={[styles.label, { color: bin.textColor }]}>
          {label}
        </Text>
      </View>
    </Marker>
  );
}
