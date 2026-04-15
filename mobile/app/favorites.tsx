import React, { useEffect, useState, useCallback } from 'react';
import { View, FlatList, StyleSheet, RefreshControl } from 'react-native';
import { Stack, router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme-context';
import { ProviderCard } from '@/components/cards/ProviderCard';
import { EmptyState } from '@/components/layout/EmptyState';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import type { ProviderWithUser } from '@/lib/types';

export default function FavoritesScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { t } = useTranslation();
  const [providers, setProviders] = useState<ProviderWithUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchFavorites = useCallback(async () => {
    if (!user) return;
    const { data: favs } = await supabase
      .from('favorites')
      .select('provider_id')
      .eq('user_id', user.id);

    if (favs && favs.length > 0) {
      const ids = favs.map((f) => f.provider_id);
      const { data } = await supabase
        .from('providers')
        .select('*, users!providers_user_id_fkey(full_name, avatar_url, email), categories(slug, name_uk, name_de, name_ru, name_en, name_tr, name_pl, name_ar, name_ro)')
        .in('id', ids);
      if (data) setProviders(data as any);
    } else {
      setProviders([]);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchFavorites(); }, [fetchFavorites]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchFavorites();
    setRefreshing(false);
  }

  if (loading) return <LoadingScreen />;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: t('nav.favorites') || 'Favorites' }} />
      <FlatList
        data={providers}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        ListEmptyComponent={
          <EmptyState
            emoji="❤️"
            title={t('favorites.empty') || 'No favorites yet'}
            subtitle={t('favorites.emptySubtitle') || 'Add providers to your favorites list'}
            actionLabel={t('providers.browse') || 'Browse Providers'}
            onAction={() => { router.back(); router.push('/(tabs)/providers'); }}
          />
        }
        renderItem={({ item }) => (
          <ProviderCard
            provider={item}
            onPress={() => { router.back(); router.push(`/(tabs)/providers/${item.id}`); }}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { padding: 16, flexGrow: 1 },
});
