import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, RefreshControl, TouchableOpacity,
} from 'react-native';
import { Stack, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { BookingCard } from '@/components/cards/BookingCard';
import { EmptyState } from '@/components/layout/EmptyState';
import { LoadingScreen } from '@/components/layout/LoadingScreen';

export default function BookingsScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { t } = useTranslation();
  const [tab, setTab] = useState<'client' | 'provider'>('client');
  const [statusFilter, setStatusFilter] = useState('');
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchBookings = useCallback(async () => {
    if (!user) return;

    let query;
    if (tab === 'client') {
      query = supabase
        .from('bookings')
        .select('*, providers(*, users!providers_user_id_fkey(full_name, avatar_url))')
        .eq('user_id', user.id);
    } else {
      // Provider bookings: first get provider id
      const { data: prov } = await supabase
        .from('providers')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (!prov) {
        setBookings([]);
        setLoading(false);
        return;
      }

      query = supabase
        .from('bookings')
        .select('*, users!bookings_user_id_fkey(full_name, avatar_url)')
        .eq('provider_id', prov.id);
    }

    if (statusFilter) query = query.eq('status', statusFilter as 'pending' | 'confirmed' | 'cancelled' | 'completed');
    query = query.order('booking_date', { ascending: false });

    const { data } = await query;
    if (data) setBookings(data);
    setLoading(false);
  }, [user, tab, statusFilter]);

  useEffect(() => { setLoading(true); fetchBookings(); }, [fetchBookings]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchBookings();
    setRefreshing(false);
  }

  async function updateBooking(bookingId: string, status: string) {
    const updates: any = { status };
    if (status === 'confirmed') updates.confirmed_at = new Date().toISOString();
    if (status === 'cancelled') {
      updates.cancelled_at = new Date().toISOString();
      updates.cancelled_by = user?.id;
    }
    await supabase.from('bookings').update(updates).eq('id', bookingId);
    fetchBookings();
  }

  const statuses = ['', 'pending', 'confirmed', 'completed', 'cancelled'];
  const statusLabelsMap: Record<string, string> = {
    '': t('common.all') || 'All',
    pending: t('bookings.status.pending') || 'Pending',
    confirmed: t('bookings.status.confirmed') || 'Confirmed',
    completed: t('bookings.status.completed') || 'Completed',
    cancelled: t('bookings.status.cancelled') || 'Cancelled',
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: t('bookings.title') || 'Bookings', headerLeft: () => (<TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>) }} />

      {/* Tab switch */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tab, { backgroundColor: colors.borderLight }, tab === 'client' && { backgroundColor: colors.primary }]}
          onPress={() => setTab('client')}
        >
          <Text style={[styles.tabText, { color: colors.textSecondary }, tab === 'client' && styles.tabTextActive]}>
            {t('bookings.myBookings') || 'My Bookings'}
          </Text>
        </TouchableOpacity>
        {user?.is_provider && (
          <TouchableOpacity
            style={[styles.tab, { backgroundColor: colors.borderLight }, tab === 'provider' && { backgroundColor: colors.primary }]}
            onPress={() => setTab('provider')}
          >
            <Text style={[styles.tabText, { color: colors.textSecondary }, tab === 'provider' && styles.tabTextActive]}>
              {t('bookings.providerBookings') || 'Provider'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Status filter */}
      <FlatList
        data={statuses}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item}
        style={styles.chipRow}
        contentContainerStyle={styles.chipList}
        renderItem={({ item }) => {
          const active = item === statusFilter;
          return (
            <TouchableOpacity
              style={[
                styles.chip,
                { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : colors.surface },
              ]}
              onPress={() => setStatusFilter(item)}
            >
              <Text style={[styles.chipText, { color: colors.textSecondary }, active && styles.chipTextActive]}>
                {statusLabelsMap[item]}
              </Text>
            </TouchableOpacity>
          );
        }}
      />

      {loading ? (
        <LoadingScreen />
      ) : (
        <FlatList
          data={bookings}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          ListEmptyComponent={
            <EmptyState
              emoji="📅"
              title={t('bookings.empty') || 'No bookings'}
              subtitle={t('bookings.emptySubtitle') || 'Your bookings will appear here'}
            />
          }
          renderItem={({ item }) => (
            <BookingCard
              booking={item}
              isProvider={tab === 'provider'}
              onConfirm={() => updateBooking(item.id, 'confirmed')}
              onCancel={() => updateBooking(item.id, 'cancelled')}
              onComplete={() => updateBooking(item.id, 'completed')}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  tabRow: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 8 },
  tab: {
    flex: 1, paddingVertical: 10, borderRadius: borderRadius.lg,
    alignItems: 'center', marginRight: 8,
  },
  tabTextActive: { color: '#fff' },
  tabText: { fontSize: 15, fontWeight: '600' },
  chipRow: { flexGrow: 0, flexShrink: 0 },
  chipList: { paddingHorizontal: 16, paddingVertical: 10 },
  chip: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: borderRadius.full,
    borderWidth: 1, marginRight: 8,
  },
  chipText: { fontSize: 13 },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  list: { paddingHorizontal: 16, paddingBottom: 16, flexGrow: 1 },
});
