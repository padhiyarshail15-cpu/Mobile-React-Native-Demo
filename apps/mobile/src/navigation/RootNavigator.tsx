import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { colors, fonts } from '@repo/ui';
import CompareScreen from '~/screens/CompareScreen';
import LocationDetailsScreen from '~/screens/LocationDetailsScreen';
import MetricDetailsScreen from '~/screens/MetricDetailsScreen';

import MainTabs from './MainTabs';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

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
    </Stack.Navigator>
  );
}
