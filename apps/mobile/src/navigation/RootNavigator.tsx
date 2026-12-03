import { Suspense, lazy } from 'react';

import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { LoadingState, colors, fonts } from '@repo/ui';
import { FEATURES } from '~/config/features';
import CompareScreen from '~/screens/CompareScreen';
import LocationDetailsScreen from '~/screens/LocationDetailsScreen';
import MetricDetailsScreen from '~/screens/MetricDetailsScreen';

import MainTabs from './MainTabs';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

// The map pulls in a native module. Loading it lazily keeps that code out of app start-up while the
// feature is switched off (see config/features.ts): it is only loaded when the screen is opened.
const ClimateMapScreen = lazy(() => import('~/screens/ClimateMapScreen'));

function ClimateMapRoute() {
  return (
    <Suspense fallback={<LoadingState message="Loading the map…" />}>
      <ClimateMapScreen />
    </Suspense>
  );
}

export default function RootNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MainTabs" component={MainTabs} />
      <Stack.Screen
        name="LocationDetails"
        component={LocationDetailsScreen}
        options={{
          headerShown: true,
          title: 'Location details',
          headerTintColor: colors.primary,
          headerTitleStyle: { fontFamily: fonts.semibold },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.background },
        }}
      />
      <Stack.Screen
        name="MetricDetails"
        component={MetricDetailsScreen}
        options={{
          headerShown: true,
          title: 'Metric details',
          headerTintColor: colors.primary,
          headerTitleStyle: { fontFamily: fonts.semibold },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.background },
        }}
      />
      <Stack.Screen
        name="Compare"
        component={CompareScreen}
        options={{
          headerShown: true,
          title: 'Compare locations',
          headerTintColor: colors.primary,
          headerTitleStyle: { fontFamily: fonts.semibold },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.background },
        }}
      />
      {FEATURES.map ? (
        <Stack.Screen
          name="ClimateMap"
          component={ClimateMapRoute}
          options={{
            headerShown: true,
            title: 'Climate map',
            headerTintColor: colors.primary,
            headerTitleStyle: { fontFamily: fonts.semibold },
            headerShadowVisible: false,
            headerStyle: { backgroundColor: colors.background },
          }}
        />
      ) : null}
    </Stack.Navigator>
  );
}
