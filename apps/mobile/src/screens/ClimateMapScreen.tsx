import { useEffect, useRef, useState } from 'react';

import { View } from 'react-native';

import MapView from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card, Chip, EmptyState, ErrorState, LoadingState } from '@repo/ui';
import { MapLegend } from '~/features/map/components/MapLegend';
import { MarkerPoint } from '~/features/map/components/MarkerPoint';
import { drawOrder, regionCoordinates } from '~/features/map/mapScale';
import type { MapRegion } from '~/features/map/mapScale';
import { useMapMarkersQuery } from '~/features/map/queries';

import { useStyles } from './ClimateMapScreen.styles';

// Space around the markers when the camera fits them, so none sits under the chips or legend.
const EDGE_PADDING = { top: 72, right: 40, bottom: 240, left: 40 };

// Shown for a moment before the camera fits the markers.
const START_REGION = {
  latitude: 25,
  longitude: 40,
  latitudeDelta: 90,
  longitudeDelta: 120,
};

const REGIONS: { key: MapRegion; label: string }[] = [
  { key: 'world', label: 'World' },
  { key: 'india', label: 'India' },
];

export default function ClimateMapScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const query = useMapMarkersQuery();
  const mapRef = useRef<MapView>(null);
  const [mapReady, setMapReady] = useState(false);
  const [region, setRegion] = useState<MapRegion>('world');
  const fitted = useRef(false);
  const data = query.data;

  const fit = (target: MapRegion) => {
    const coordinates = regionCoordinates(target, data?.markers ?? []);
    if (coordinates.length > 0) {
      mapRef.current?.fitToCoordinates(coordinates, {
        edgePadding: EDGE_PADDING,
        animated: true,
      });
    }
  };

  // Fit every marker once, as soon as both the map and the markers are there.
  useEffect(() => {
    if (mapReady && data && !fitted.current) {
      fitted.current = true;
      const coordinates = regionCoordinates('world', data.markers);
      if (coordinates.length > 0) {
        mapRef.current?.fitToCoordinates(coordinates, {
          edgePadding: EDGE_PADDING,
          animated: false,
        });
      }
    }
  }, [mapReady, data]);

  const choose = (target: MapRegion) => {
    setRegion(target);
    fit(target);
  };

  let panel = null;
  if (query.isPending) {
    panel = <LoadingState message="Loading the map…" />;
  } else if (query.isError) {
    panel = (
      <ErrorState
        message={query.error.message}
        onRetry={() => {
          query.refetch();
        }}
      />
    );
  } else if (data && data.markers.length === 0) {
    panel = (
      <EmptyState
        title="No places to show"
        message="There is no climate data to put on the map yet."
      />
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={START_REGION}
        onMapReady={() => setMapReady(true)}
        rotateEnabled={false}
        pitchEnabled={false}
        toolbarEnabled={false}>
        {data
          ? drawOrder(data.markers).map(marker => (
              <MarkerPoint
                key={marker.id}
                marker={marker}
                baseline={data.baseline.period}
                unit={data.unit}
              />
            ))
          : null}
      </MapView>

      <View style={styles.top} pointerEvents="box-none">
        {REGIONS.map(({ key, label }) => (
          <Chip
            key={key}
            label={label}
            selected={region === key}
            onPress={() => choose(key)}
            accessibilityHint={`Moves the map to show ${
              key === 'india' ? 'India' : 'every place'
            }`}
          />
        ))}
      </View>

      <View
        style={[styles.bottom, { bottom: insets.bottom + 16 }]}
        pointerEvents="box-none">
        {panel ? <Card>{panel}</Card> : null}
        {data && data.markers.length > 0 ? <MapLegend data={data} /> : null}
      </View>
    </View>
  );
}
