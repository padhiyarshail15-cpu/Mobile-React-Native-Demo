import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Compass, House, MessageCircle, User } from 'lucide-react-native';

import { colors, fonts, Icon } from '@repo/ui';
import type { IconGlyph } from '@repo/ui';
import ExploreScreen from '~/screens/ExploreScreen';
import HomeScreen from '~/screens/HomeScreen';
import PlaceholderScreen from '~/screens/PlaceholderScreen';

import type { MainTabParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();

// Outline when inactive, tinted fill when active (see Icon).
const tabIcon =
  (glyph: IconGlyph) =>
  ({ color, focused }: { color: string; focused: boolean }) =>
    <Icon icon={glyph} size={24} color={color} active={focused} />;

export default function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontFamily: fonts.regular, fontSize: 12 },
      }}>
      <Tab.Screen
        name="Home"
        options={{ title: 'Home', tabBarIcon: tabIcon(House) }}
        component={HomeScreen}
      />
      <Tab.Screen
        name="Explore"
        options={{ title: 'Explore', tabBarIcon: tabIcon(Compass) }}
        component={ExploreScreen}
      />
      <Tab.Screen
        name="AskAi"
        options={{ title: 'Ask AI', tabBarIcon: tabIcon(MessageCircle) }}>
        {() => <PlaceholderScreen title="Ask AI" />}
      </Tab.Screen>
      <Tab.Screen
        name="Profile"
        options={{ title: 'Profile', tabBarIcon: tabIcon(User) }}>
        {() => <PlaceholderScreen title="Profile" />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}
