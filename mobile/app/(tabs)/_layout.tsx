import React, { useEffect, useState } from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme-context';

function TabBarIcon({ name, color, badge }: { name: any; color: string; badge?: number }) {
  return (
    <View>
      <Ionicons name={name} size={24} color={color} />
      {badge && badge > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text>
        </View>
      ) : null}
    </View>
  );
}

export default function TabLayout() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { colors } = useTheme();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    async function fetchUnread() {
      const { data } = await supabase
        .from('conversations')
        .select('participant_1, participant_2, unread_count_1, unread_count_2')
        .or(`participant_1.eq.${user!.id},participant_2.eq.${user!.id}`);
      if (data) {
        const total = data.reduce((sum, c) => {
          const count = c.participant_1 === user!.id ? c.unread_count_1 : c.unread_count_2;
          return sum + count;
        }, 0);
        setUnreadCount(total);
      }
    }
    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    return () => clearInterval(interval);
  }, [user]);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          borderTopColor: colors.borderLight,
          backgroundColor: colors.surface,
          height: 85,
          paddingTop: 6,
        },
        tabBarLabelStyle: styles.tabLabel,
        headerStyle: { backgroundColor: colors.surface },
        headerTitleStyle: { fontWeight: '700', color: colors.text },
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('nav.home') || 'Home',
          headerShown: false,
          tabBarIcon: ({ color }) => <TabBarIcon name="home-outline" color={color} />,
        }}
      />
      <Tabs.Screen
        name="providers"
        options={{
          title: t('nav.providers') || 'Providers',
          headerShown: false,
          tabBarIcon: ({ color }) => <TabBarIcon name="search-outline" color={color} />,
        }}
      />
      <Tabs.Screen
        name="requests"
        options={{
          title: t('nav.requests') || 'Requests',
          headerShown: false,
          tabBarIcon: ({ color }) => <TabBarIcon name="clipboard-outline" color={color} />,
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: t('nav.messages') || 'Messages',
          headerShown: false,
          tabBarIcon: ({ color }) => <TabBarIcon name="chatbubbles-outline" color={color} badge={unreadCount} />,
        }}
        listeners={({ navigation }) => ({
          tabPress: () => {
            // Always navigate to messages list (pop out of any open chat)
            navigation.navigate('messages', { screen: 'index' });
          },
        })}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('nav.profile') || 'Profile',
          headerShown: false,
          tabBarIcon: ({ color }) => <TabBarIcon name="person-outline" color={color} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    backgroundColor: '#ef4444',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
});
