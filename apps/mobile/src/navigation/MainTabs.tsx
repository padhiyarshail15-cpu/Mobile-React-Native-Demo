import { Pressable, type PressableProps } from 'react-native';

import {
  createBottomTabNavigator,
  type BottomTabBarButtonProps,
} from '@react-navigation/bottom-tabs';
import {
  BookOpen,
  Compass,
  House,
  MessageCircle,
  User,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts, Icon, radius } from '@repo/ui';
import type { IconGlyph } from '@repo/ui';
import { FEATURES } from '~/config/features';
import AskAiScreen from '~/screens/AskAiScreen';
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

// The library rounds only the item wrapper; rounding the button itself keeps the green active
// background a full pill whatever the item's height.
function PillTabButton({ style, children, ...rest }: BottomTabBarButtonProps) {
  return (
    <Pressable
      {...(rest as PressableProps)}
      style={[style, { borderRadius: radius.lg }]}>
      {children}
    </Pressable>
  );
}

export default function MainTabs() {
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        // The active tab sits on a green pill with a white icon and label.
        tabBarActiveTintColor: colors.onDark,
        tabBarActiveBackgroundColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontFamily: fonts.regular, fontSize: 12 },
        // Taller than the default so the pill has room around the icon and label.
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopWidth: 0,
          height: 70 + insets.bottom,
          paddingTop: 6,
          paddingHorizontal: 6,
        },
        tabBarItemStyle: {
          marginHorizontal: 2,
          marginBottom: 6,
        },
        tabBarButton: PillTabButton,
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
      {FEATURES.assistant ? (
        <Tab.Screen
          name="AskAi"
          options={{ title: 'Ask AI', tabBarIcon: tabIcon(MessageCircle) }}
          component={AskAiScreen}
        />
      ) : (
        <Tab.Screen
          name="AskAi"
          options={{ title: 'Ask AI', tabBarIcon: tabIcon(MessageCircle) }}>
          {() => <PlaceholderScreen title="Ask AI" />}
        </Tab.Screen>
      )}
      <Tab.Screen
        name="Learn"
        options={{ title: 'Learn', tabBarIcon: tabIcon(BookOpen) }}>
        {() => <PlaceholderScreen title="Learn" />}
      </Tab.Screen>
      <Tab.Screen
        name="Profile"
        options={{ title: 'Profile', tabBarIcon: tabIcon(User) }}>
        {() => <PlaceholderScreen title="Profile" />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}
