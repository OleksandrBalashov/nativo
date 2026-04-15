import React, { useEffect, useState } from 'react';
import { View, FlatList, StyleSheet, TouchableOpacity } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { getCategoryName } from '@/lib/utils';
import { useTheme } from '@/lib/theme-context';
import { ProviderCard } from '@/components/cards/ProviderCard';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import { EmptyState } from '@/components/layout/EmptyState';
import type { Category, ProviderWithUser } from '@/lib/types';

export default function CategoryDetailScreen() {
  const { colors } = useTheme();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { language, t } = useTranslation();
  const [category, setCategory] = useState<Category | null>(null);
  const [providers, setProviders] = useState<ProviderWithUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const { data: cat } = await supabase
        .from('categories')
        .select('*')
        .eq('slug', slug)
        .single();

      if (cat) {
        setCategory(cat);
        const { data: provs } = await supabase
          .from('providers')
          .select('*, users!providers_user_id_fkey(full_name, avatar_url, email), categories(slug, name_uk, name_de, name_ru, name_en, name_tr, name_pl, name_ar, name_ro)')
          .eq('category_id', cat.id)
          .eq('is_active', true)
          .order('rating', { ascending: false });
        if (provs) setProviders(provs as any);
      }
      setLoading(false);
    }
    load();
  }, [slug]);

  if (loading) return <LoadingScreen />;

  const title = category ? getCategoryName(category, language) : '';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{
        headerShown: true,
        title,
        headerBackTitle: t('common.back') || 'Back',
        headerLeft: () => (
          <TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
        ),
      }} />
      <FlatList
        data={providers}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <EmptyState
            emoji="🔍"
            title={t('providers.empty') || 'No providers found'}
            subtitle={t('providers.emptySubtitle') || 'Try a different category'}
          />
        }
        renderItem={({ item }) => (
          <ProviderCard
            provider={item}
            onPress={() => router.push(`/(tabs)/providers/${item.id}`)}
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
