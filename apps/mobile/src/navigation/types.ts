import type { NavigatorScreenParams } from '@react-navigation/native';

import type { Location } from '~/features/locations/types';

export type MainTabParamList = {
  Home: undefined;
  Explore: undefined;
  AskAi: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  LocationDetails: { location: Location };
  MetricDetails: { location: Location };
};
