import type { NavigatorScreenParams } from '@react-navigation/native';

import type { Location } from '~/features/locations/types';

export type MainTabParamList = {
  Home: undefined;
  Explore: undefined;
  // prefill: a question to put in the input, when opened from another screen.
  AskAi: { prefill?: string } | undefined;
  Learn: undefined;
  Profile: undefined;
};

export type LocationDetailsTab = 'overview' | 'history';

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  // initialTab: which tab to open on (Home's History shortcut opens on History).
  LocationDetails: { location: Location; initialTab?: LocationDetailsTab };
  // first: the place to start from, when Compare is opened from a place.
  Compare: { first?: Location } | undefined;
  ClimateMap: undefined;
};
