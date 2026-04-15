import React, { useEffect, useState, useCallback } from 'react';
import {
  View, StyleSheet, FlatList, TouchableOpacity, RefreshControl, Text,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { getCategoryName } from '@/lib/utils';
import { SearchBar } from '@/components/SearchBar';
import { RequestCard } from '@/components/cards/RequestCard';
import { EmptyState } from '@/components/layout/EmptyState';
import type { RequestWithRelations, Category } from '@/lib/types';

export default function RequestsListScreen() {
  const { mine } = useLocalSearchParams<{ mine?: string }>();
  const { user } = useAuth();
  const { t, language } = useTranslation();
  const { colors } = useTheme();
  const [tab, setTab] = useState<'all' | 'mine'>(mine === 'true' ? 'mine' : 'all');
  const [search, setSearch] = useState('');
  const [requests, setRequests] = useState<RequestWithRelations[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchRequests = useCallback(async () => {
    let query = supabase
      .from('requests')
      .select('*, users!requests_user_id_fkey(full_name), categories(slug, name_uk, name_de, name_ru, name_en, name_tr, name_pl, name_ar, name_ro)')
      .order('created_at', { ascending: false });

    if (tab === 'mine' && user?.id) {
      query = query.eq('user_id', user.id);
      if (statusFilter) query = query.eq('status', statusFilter as any);
    } else {
      // Marketplace: only open requests
      query = query.eq('status', 'open');
      if (selectedCategory) query = query.eq('category_id', Number(selectedCategory));
    }

    if (search.trim()) {
      query = query.or(`title.ilike.%${search.trim()}%,city.ilike.%${search.trim()}%`);
    }

    const { data } = await query.limit(50);
    if (data) setRequests(data as any);
    setLoading(false);
  }, [search, selectedCategory, statusFilter, tab, user]);

  useEffect(() => {
    supabase.from('categories').select('*').eq('is_active', true).order('sort_order')
      .then(({ data }) => { if (data) setCategories(data); });
  }, []);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(fetchRequests, 300);
    return () => clearTimeout(timer);
  }, [fetchRequests]);

  function switchTab(newTab: 'all' | 'mine') {
    if (newTab === tab) return;
    setTab(newTab);
    setSearch('');
    setSelectedCategory('');
    setStatusFilter('');
  }

  async function onRefresh() {
    setRefreshing(true);
    await fetchRequests();
    setRefreshing(false);
  }

  const statuses = [
    { key: '', label: t('common.all') || 'All' },
    { key: 'open', label: t('requests.status.open') || 'Open' },
    { key: 'in_progress', label: t('requests.status.inProgress') || 'In Progress' },
    { key: 'completed', label: t('requests.status.completed') || 'Completed' },
    { key: 'cancelled', label: t('requests.status.cancelled') || 'Cancelled' },
  ];

  const categoryChips = [
    { id: 0, label: t('common.all') || 'All', value: '' },
    ...categories.map((c) => ({
      id: c.id,
      label: getCategoryName(c, language),
      value: String(c.id),
    })),
  ];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>{t('requests.title') || 'Requests'}</Text>
      </View>

      {/* Tab switch */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tab, { backgroundColor: colors.borderLight }, tab === 'all' && { backgroundColor: colors.primary }]}
          onPress={() => switchTab('all')}
        >
          <Text style={[styles.tabText, { color: colors.textSecondary }, tab === 'all' && styles.tabTextActive]}>
            {t('requests.allRequests') || 'All Requests'}
          </Text>
        </TouchableOpacity>
        {user && (
          <TouchableOpacity
            style={[styles.tab, { backgroundColor: colors.borderLight }, tab === 'mine' && { backgroundColor: colors.primary }]}
            onPress={() => switchTab('mine')}
          >
            <Text style={[styles.tabText, { color: colors.textSecondary }, tab === 'mine' && styles.tabTextActive]}>
              {t('requests.myRequests') || 'My Requests'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.searchRow}>
        <SearchBar value={search} onChangeText={setSearch} placeholder={t('requests.search') || 'Search requests...'} />
      </View>

      {/* Filters: categories for marketplace, statuses for my requests */}
      {tab === 'all' ? (
        <FlatList
          data={categoryChips}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => String(item.id)}
          style={styles.chipRow}
          contentContainerStyle={styles.chipList}
          renderItem={({ item }) => {
            const active = item.value === selectedCategory;
            return (
              <TouchableOpacity
                style={[styles.chip, { backgroundColor: active ? colors.primary : colors.surface, borderColor: active ? colors.primary : colors.border }]}
                onPress={() => setSelectedCategory(item.value)}
              >
                <Text style={[styles.chipText, { color: active ? '#fff' : colors.text }]}>{item.label}</Text>
              </TouchableOpacity>
            );
          }}
        />
      ) : (
        <FlatList
          data={statuses}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => item.key || '_all'}
          style={styles.chipRow}
          contentContainerStyle={styles.chipList}
          renderItem={({ item }) => {
            const active = item.key === statusFilter;
            return (
              <TouchableOpacity
                style={[styles.chip, { backgroundColor: active ? colors.primary : colors.surface, borderColor: active ? colors.primary : colors.border }]}
                onPress={() => setStatusFilter(item.key)}
              >
                <Text style={[styles.chipText, { color: active ? '#fff' : colors.text }]}>{item.label}</Text>
              </TouchableOpacity>
            );
          }}
        />
      )}

      <FlatList
        data={requests}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        ListEmptyComponent={
          <EmptyState
            emoji="📋"
            title={tab === 'mine'
              ? (t('requests.emptyMine') || 'You have no requests yet')
              : (t('requests.empty') || 'No requests found')}
            subtitle={tab === 'mine'
              ? (t('requests.emptyMineSubtitle') || 'Create your first request')
              : (t('requests.emptySubtitle') || 'Be the first to create a request')}
          />
        }
        renderItem={({ item }) => (
          <RequestCard
            request={item}
            onPress={() => router.push(`/(tabs)/requests/${item.id}`)}
          />
        )}
      />

      {/* FAB */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => router.push('/(tabs)/requests/new')}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { paddingHorizontal: 16, paddingVertical: 12 },
  title: { fontSize: 24, fontWeight: '800' },
  tabRow: { flexDirection: 'row', paddingHorizontal: 16, marginBottom: 8 },
  tab: {
    flex: 1, paddingVertical: 10, borderRadius: borderRadius.lg,
    alignItems: 'center', marginRight: 8,
  },
  tabTextActive: { color: '#fff' },
  tabText: { fontSize: 15, fontWeight: '600' },
  searchRow: { paddingHorizontal: 16, marginBottom: 8 },
  chipRow: { flexGrow: 0, flexShrink: 0 },
  chipList: { paddingHorizontal: 16, paddingBottom: 8 },
  chip: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: borderRadius.full,
    borderWidth: 1, marginRight: 8, flexShrink: 0,
  },
  chipText: { fontSize: 14, fontWeight: '500' },
  list: { paddingHorizontal: 16, paddingBottom: 80, flexGrow: 1 },
  fab: {
    position: 'absolute', bottom: 24, right: 20,
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: '#6c8aff', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 6, elevation: 8,
  },
});
