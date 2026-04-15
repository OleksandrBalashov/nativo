import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, RefreshControl, TouchableOpacity, Alert, TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { borderRadius, shadows, spacing } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import { EmptyState } from '@/components/layout/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';

interface UserRow {
  id: string;
  email: string;
  full_name: string | null;
  city: string | null;
  is_provider: boolean;
  is_admin: boolean;
  created_at: string;
  last_seen: string | null;
}

type FilterKey = 'all' | 'providers' | 'admins';

function formatLastSeen(
  lastSeen: string | null,
  t: (key: string, params?: Record<string, string | number>) => string,
  colors: any,
): { label: string; color: string } {
  if (!lastSeen) {
    return { label: t('admin.users.never') || 'Never', color: colors.textMuted };
  }

  const now = Date.now();
  const seen = new Date(lastSeen).getTime();
  const diffMs = now - seen;
  const diffMin = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);

  if (diffMin < 5) {
    return { label: t('admin.users.online') || 'Online', color: colors.success };
  }
  if (diffMin < 60) {
    return {
      label: (t('admin.users.minutesAgo') || '{count} min ago').replace('{count}', String(diffMin)),
      color: colors.textSecondary,
    };
  }
  if (diffHours < 24) {
    return {
      label: (t('admin.users.hoursAgo') || '{count} h ago').replace('{count}', String(diffHours)),
      color: colors.textSecondary,
    };
  }

  const d = new Date(lastSeen);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return { label: `${dd}.${mm}.${yyyy}`, color: colors.textMuted };
}

export default function AdminUsersScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { t } = useTranslation();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');

  const fetchUsers = useCallback(async () => {
    const { data } = await supabase
      .from('users')
      .select('id, email, full_name, city, is_provider, is_admin, created_at, last_seen')
      .order('created_at', { ascending: false });
    if (data) setUsers(data as UserRow[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchUsers();
    setRefreshing(false);
  }

  const filters: { key: FilterKey; label: string }[] = [
    { key: 'all', label: t('admin.users.all') || 'All' },
    { key: 'providers', label: t('admin.users.providers') || 'Providers' },
    { key: 'admins', label: t('admin.users.admins') || 'Admins' },
  ];

  const filteredUsers = useMemo(() => {
    let list = users;

    if (filter === 'providers') {
      list = list.filter((u) => u.is_provider);
    } else if (filter === 'admins') {
      list = list.filter((u) => u.is_admin);
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (u) =>
          (u.email && u.email.toLowerCase().includes(q)) ||
          (u.full_name && u.full_name.toLowerCase().includes(q)),
      );
    }

    return list;
  }, [users, filter, search]);

  async function toggleAdmin(userId: string, currentIsAdmin: boolean) {
    const actionLabel = currentIsAdmin
      ? t('admin.users.removeAdmin') || 'Remove admin'
      : t('admin.users.makeAdmin') || 'Make admin';

    Alert.alert(
      actionLabel,
      undefined,
      [
        { text: t('common.cancel') || 'Cancel', style: 'cancel' },
        {
          text: t('common.confirm') || 'Confirm',
          style: currentIsAdmin ? 'destructive' : 'default',
          onPress: async () => {
            const { error } = await supabase
              .from('users')
              .update({ is_admin: !currentIsAdmin } as any)
              .eq('id', userId);

            if (error) {
              Alert.alert(t('admin.users.errorUpdating') || 'Update error');
              return;
            }

            setUsers((prev) =>
              prev.map((u) => (u.id === userId ? { ...u, is_admin: !currentIsAdmin } : u)),
            );
          },
        },
      ],
    );
  }

  if (!user?.is_admin) {
    router.back();
    return null;
  }

  if (loading) return <LoadingScreen />;

  const renderUserCard = ({ item }: { item: UserRow }) => {
    const lastSeen = formatLastSeen(item.last_seen, t, colors);
    const isOnline = item.last_seen
      ? Date.now() - new Date(item.last_seen).getTime() < 5 * 60000
      : false;

    return (
      <TouchableOpacity
        style={[styles.card, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
        activeOpacity={0.7}
        onPress={() => toggleAdmin(item.id, item.is_admin)}
      >
        <View style={styles.cardRow}>
          <Avatar
            uri={null}
            name={item.full_name || item.email}
            size={40}
            showOnline={isOnline}
          />
          <View style={styles.cardInfo}>
            <Text style={[styles.cardName, { color: colors.text }]} numberOfLines={1}>
              {item.full_name || item.email.split('@')[0]}
            </Text>
            <Text style={[styles.cardEmail, { color: colors.textMuted }]} numberOfLines={1}>
              {item.email}
            </Text>
          </View>
        </View>

        <View style={styles.cardBadges}>
          {item.city && (
            <Badge
              label={item.city}
              color={colors.info}
              backgroundColor={colors.infoBg}
              size="sm"
            />
          )}
          {item.is_provider && (
            <Badge
              label={t('admin.users.provider') || 'Provider'}
              color={colors.accent}
              backgroundColor={colors.successBg}
              size="sm"
            />
          )}
          {item.is_admin && (
            <Badge
              label={t('admin.users.admin') || 'Admin'}
              color={colors.error}
              backgroundColor={colors.errorBg}
              size="sm"
            />
          )}
        </View>

        <View style={[styles.cardFooter, { borderTopColor: colors.borderLight }]}>
          <View style={styles.lastSeenRow}>
            <Ionicons name="time-outline" size={14} color={lastSeen.color} />
            <Text style={[styles.lastSeenText, { color: lastSeen.color }]}>
              {lastSeen.label}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t('admin.users.title') || 'Users'}</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={[styles.searchContainer, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
        <Ionicons name="search-outline" size={18} color={colors.textMuted} style={styles.searchIcon} />
        <TextInput
          style={[styles.searchInput, { color: colors.text }]}
          placeholder={t('admin.users.searchPlaceholder') || 'Search by email or name...'}
          placeholderTextColor={colors.textMuted}
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')} style={styles.clearBtn}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.chipRow}>
        {filters.map((f) => {
          const active = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.borderLight }, active && { backgroundColor: colors.primary, borderColor: colors.primary }]}
              onPress={() => setFilter(f.key)}
            >
              <Text style={[styles.chipText, { color: colors.textSecondary }, active && { color: '#ffffff' }]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={[styles.totalCount, { color: colors.textMuted }]}>
        {(t('admin.users.totalCount') || 'Total: {count} users').replace('{count}', String(filteredUsers.length))}
      </Text>

      <FlatList
        data={filteredUsers}
        keyExtractor={(item) => item.id}
        renderItem={renderUserCard}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        ListEmptyComponent={
          <EmptyState
            icon="people-outline"
            title={t('admin.users.noUsers') || 'No users found'}
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 10,
  },
  clearBtn: {
    padding: 4,
  },
  chipRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 12,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  totalCount: {
    fontSize: 13,
    paddingHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
  },
  list: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 32,
    flexGrow: 1,
  },
  card: {
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardInfo: {
    flex: 1,
    marginLeft: 12,
  },
  cardName: {
    fontSize: 15,
    fontWeight: '600',
  },
  cardEmail: {
    fontSize: 13,
    marginTop: 1,
  },
  cardBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  lastSeenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  lastSeenText: {
    fontSize: 12,
    fontWeight: '500',
  },
});
