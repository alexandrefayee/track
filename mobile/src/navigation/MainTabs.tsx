import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DiscoveryFeedScreen } from '../screens/DiscoveryFeedScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { GenreMasteryScreen } from '../screens/GenreMasteryScreen';
import { Text } from 'react-native';

const Tab = createBottomTabNavigator();

export function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: () => <Text>{route.name === 'Feed' ? '🎵' : route.name === 'Mastery' ? '📊' : '👤'}</Text>,
      })}
    >
      <Tab.Screen name="Feed" component={DiscoveryFeedScreen} />
      <Tab.Screen name="Mastery" component={GenreMasteryScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
