import React, { useEffect, useState, useCallback } from 'react';
import {
  View, FlatList, StyleSheet, RefreshControl, TouchableOpacity, Text,
} from 'react-native';
import { Stack, router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme-context';
import { NotificationCard } from '@/components/cards/NotificationCard';
import { EmptyState } from '@/components/layout/EmptyState';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import type { Notification } from '@/lib/types';

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { t } = useTranslation();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);
    if (data) setNotifications(data);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchNotifications(); }, [fetchNotifications]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchNotifications();
    setRefreshing(false);
  }

  async function markAsRead(notifId: string) {
    await supabase.from('notifications').update({ is_read: true }).eq('id', notifId);
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, is_read: true } : n))
    );
  }

  async function markAllRead() {
    if (!user) return;
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  }

  function handleNotificationPress(notif: Notification) {
    markAsRead(notif.id);
    // Navigate based on link
    if (notif.link) {
      const link = notif.link;
      if (link.includes('/providers/')) {
        const id = link.split('/providers/')[1];
        router.back();
        router.push(`/(tabs)/providers/${id}`);
      } else if (link.includes('/requests/')) {
        const id = link.split('/requests/')[1];
        router.back();
        router.push(`/(tabs)/requests/${id}`);
      } else if (link.includes('/messages/') || link.includes('/messages')) {
        router.back();
        router.push('/(tabs)/messages');
      } else if (link.includes('/bookings')) {
        router.back();
        router.push('/bookings');
      }
    }
  }

  if (loading) return <LoadingScreen />;

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{
          title: t('notifications.title') || 'Notifications',
          headerRight: () =>
            unreadCount > 0 ? (
              <TouchableOpacity onPress={markAllRead}>
                <Text style={[styles.markAll, { color: colors.primary }]}>{t('notifications.markAllRead') || 'Mark all read'}</Text>
              </TouchableOpacity>
            ) : null,
        }}
      />
      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        ListEmptyComponent={
          <EmptyState
            emoji="🔔"
            title={t('notifications.empty') || 'No notifications'}
            subtitle={t('notifications.emptySubtitle') || 'You\'re all caught up'}
          />
        }
        renderItem={({ item }) => (
          <NotificationCard notification={item} onPress={() => handleNotificationPress(item)} />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { paddingHorizontal: 16, flexGrow: 1 },
  markAll: { fontSize: 14, fontWeight: '600' },
});
