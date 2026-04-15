import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View, StyleSheet, FlatList, TouchableOpacity, RefreshControl, Text, ScrollView, Dimensions, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { SearchBar } from '@/components/SearchBar';
import { ProviderCard } from '@/components/cards/ProviderCard';
import { EmptyState } from '@/components/layout/EmptyState';
import { ProviderCardSkeleton } from '@/components/ui/Skeleton';
import { RecentSearches } from '@/components/ui/RecentSearches';
import { getCitiesForCountry, SERVICE_LANGUAGES } from '@/lib/constants';
import { useAuth } from '@/lib/auth';
import { useRecentSearches } from '@/hooks/useRecentSearches';
import type { ProviderWithUser, Category } from '@/lib/types';

// Top languages shown in the filter (most common for our audience)
const FILTER_LANGUAGES = SERVICE_LANGUAGES.filter((l) =>
  ['uk', 'ru', 'de', 'en', 'pl'].includes(l.code),
);

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const POPULAR_CARD_WIDTH = Math.min(300, Math.max(240, SCREEN_WIDTH * 0.72));

export default function ProvidersListScreen() {
  const { t, language } = useTranslation();
  const { user } = useAuth();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ search?: string; category?: string }>();
  const [search, setSearch] = useState(params.search || '');
  const [providers, setProviders] = useState<ProviderWithUser[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState(params.category || '');
  const [selectedCity, setSelectedCity] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sortBy, setSortBy] = useState<'rating' | 'reviews' | 'newest'>('rating');
  const [showCityFilter, setShowCityFilter] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [minRating, setMinRating] = useState(0);
  const [selectedLanguage, setSelectedLanguage] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [popularProviders, setPopularProviders] = useState<ProviderWithUser[]>([]);
  const [searchFocused, setSearchFocused] = useState(false);
  const { searches: recentSearches, addSearch, removeSearch, clearAll } = useRecentSearches();

  const handleSearchSubmit = useCallback(() => {
    if (search.trim()) {
      addSearch(search.trim(), 'provider');
    }
  }, [search, addSearch]);

  const handleRecentSelect = useCallback((query: string) => {
    setSearch(query);
    setSearchFocused(false);
    // addSearch moves it to the front so the order stays fresh
    addSearch(query, 'provider');
  }, [addSearch]);

  const fetchProviders = useCallback(async () => {
    let query = supabase
      .from('providers')
      .select('*, users!providers_user_id_fkey(full_name, avatar_url, email), categories(slug, name_uk, name_de, name_ru, name_en, name_tr, name_pl, name_ar, name_ro)')
      .eq('is_active', true);

    if (selectedCategory) {
      query = query.eq('category_id', Number(selectedCategory));
    }

    if (selectedCity) {
      query = query.eq('city', selectedCity);
    }

    if (search.trim()) {
      query = query.or(`title.ilike.%${search.trim()}%,city.ilike.%${search.trim()}%`);
    }

    if (verifiedOnly) {
      query = query.eq('is_verified', true);
    }

    if (minRating > 0) {
      query = query.gte('rating', minRating);
    }

    if (selectedLanguage) {
      query = (query as any).contains('languages_spoken', [selectedLanguage]);
    }

    if (priceMax && Number(priceMax) > 0) {
      query = query.lte('price_from', Number(priceMax));
    }

    if (sortBy === 'rating') query = query.order('rating', { ascending: false });
    else if (sortBy === 'reviews') query = query.order('reviews_count', { ascending: false });
    else query = query.order('created_at', { ascending: false });

    const { data } = await query.limit(50);
    if (data) setProviders(data as any);
    setLoading(false);
  }, [search, selectedCategory, selectedCity, sortBy, verifiedOnly, minRating, selectedLanguage, priceMax]);

  useEffect(() => {
    supabase.from('categories').select('*').eq('is_active', true).order('sort_order')
      .then(({ data }) => { if (data) setCategories(data); });
  }, []);

  // Fetch popular providers in user's city
  useEffect(() => {
    if (!user?.city) return;
    supabase
      .from('providers')
      .select('*, users!providers_user_id_fkey(full_name, avatar_url, email), categories(slug, name_uk, name_de, name_ru, name_en, name_tr, name_pl, name_ar, name_ro)')
      .eq('is_active', true)
      .eq('city', user.city)
      .order('rating', { ascending: false })
      .order('reviews_count', { ascending: false })
      .limit(6)
      .then(({ data }) => { if (data) setPopularProviders(data as any); });
  }, [user?.city]);

  useEffect(() => {
    const timer = setTimeout(() => fetchProviders(), 300);
    return () => clearTimeout(timer);
  }, [fetchProviders]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchProviders();
    setRefreshing(false);
  }

  const getCategoryName = (cat: Category) => {
    const key = `name_${language}` as keyof Category;
    return (cat[key] as string) || cat.name_en || cat.name_uk;
  };

  const cityFilterOptions = useMemo(() => {
    return [...getCitiesForCountry(user?.country || 'DE')]
      .sort((a, b) => a.localeCompare(b, language, { sensitivity: 'base' }));
  }, [user?.country, language]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>{t('providers.title') || 'Providers'}</Text>
        <TouchableOpacity onPress={() => router.push('/(tabs)/providers/map')}>
          <Ionicons name="map-outline" size={24} color={colors.primary} />
        </TouchableOpacity>
      </View>

      <View style={styles.searchRow}>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder={t('providers.search') || 'Search providers...'}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          onSubmit={handleSearchSubmit}
        />
        {searchFocused && !search.trim() && (
          <RecentSearches
            searches={recentSearches}
            onSelect={handleRecentSelect}
            onRemove={removeSearch}
            onClearAll={clearAll}
          />
        )}
      </View>

      {/* Category chips */}
      <FlatList
        data={[{ id: 0, name_uk: t('common.all') || 'All', slug: '' } as any, ...categories]}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => String(item.id)}
        style={styles.chipRow}
        contentContainerStyle={styles.chipList}
        renderItem={({ item }) => {
          const active = item.id === 0 ? !selectedCategory : String(item.id) === selectedCategory;
          return (
            <TouchableOpacity
              style={[styles.chip, { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : colors.surface }]}
              onPress={() => setSelectedCategory(item.id === 0 ? '' : String(item.id))}
            >
              <Text style={[styles.chipText, { color: active ? '#fff' : colors.text }]} numberOfLines={1}>
                {item.id === 0 ? item.name_uk : getCategoryName(item)}
              </Text>
            </TouchableOpacity>
          );
        }}
      />

      {/* Advanced filters */}
      <ScrollView
        keyboardDismissMode="on-drag"
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterRow}
        contentContainerStyle={styles.filterRowContent}
      >
        <TouchableOpacity
          style={[styles.cityBtn, { borderColor: selectedCity ? colors.primary : colors.border, backgroundColor: selectedCity ? colors.primary : colors.surface }]}
          onPress={() => setShowCityFilter(!showCityFilter)}
        >
          <Ionicons name="location-outline" size={16} color={selectedCity ? '#fff' : colors.textSecondary} />
          <Text style={[styles.cityBtnText, { color: selectedCity ? '#fff' : colors.textSecondary }]} numberOfLines={1}>
            {selectedCity || t('providers.list.allCities') || 'All cities'}
          </Text>
          <Ionicons name="chevron-down" size={14} color={selectedCity ? '#fff' : colors.textSecondary} />
        </TouchableOpacity>

        {selectedCity ? (
          <TouchableOpacity
            style={[styles.clearCityBtn, { borderColor: colors.primary, backgroundColor: colors.infoBg }]}
            onPress={() => { setSelectedCity(''); setShowCityFilter(false); }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close" size={14} color={colors.primary} />
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          style={[styles.filterChip, { borderColor: verifiedOnly ? colors.primary : colors.border, backgroundColor: verifiedOnly ? colors.primary : colors.surface }]}
          onPress={() => setVerifiedOnly(!verifiedOnly)}
        >
          <Ionicons name="shield-checkmark" size={14} color={verifiedOnly ? '#fff' : colors.textSecondary} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, { borderColor: minRating > 0 ? colors.primary : colors.border, backgroundColor: minRating > 0 ? colors.primary : colors.surface }]}
          onPress={() => setMinRating(minRating >= 4 ? 0 : minRating + 1)}
        >
          <Text style={{ fontSize: 13, color: minRating > 0 ? '#fff' : colors.textSecondary, fontWeight: minRating > 0 ? '600' : '400' }}>
            {minRating > 0 ? `${minRating}+⭐` : '⭐'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, { borderColor: priceMax ? colors.primary : colors.border, backgroundColor: priceMax ? colors.primary : colors.surface, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 }]}
          onPress={() => {
            Alert.prompt(
              t('providers.list.priceFrom') || 'Max price (€)',
              '',
              (value) => setPriceMax(value || ''),
              'plain-text',
              priceMax,
              'numeric'
            );
          }}
        >
          <Text style={{ fontSize: 13, color: priceMax ? '#fff' : colors.textSecondary, fontWeight: priceMax ? '600' : '400' }}>
            {priceMax ? `≤${priceMax}€` : '€'}
          </Text>
          {priceMax ? (
            <TouchableOpacity onPress={() => setPriceMax('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close-circle" size={14} color="#fff" style={{ marginLeft: 4 }} />
            </TouchableOpacity>
          ) : null}
        </TouchableOpacity>

        <View style={styles.sortRow}>
          {(['rating', 'reviews', 'newest'] as const).map((s) => (
            <TouchableOpacity
              key={s}
              style={[styles.sortBtn, { backgroundColor: sortBy === s ? colors.infoBg : colors.borderLight }]}
              onPress={() => setSortBy(s)}
            >
              <Text style={{ fontSize: 13, color: sortBy === s ? colors.primary : colors.textSecondary, fontWeight: sortBy === s ? '600' : '400' }}>
                {s === 'rating' ? '⭐' : s === 'reviews' ? '💬' : '🆕'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {/* Language filter chips */}
      <FlatList
        data={[{ code: '', label_en: t('providers.list.allLanguages') || 'All languages' } as any, ...FILTER_LANGUAGES]}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.code || '__all__'}
        style={styles.chipRow}
        contentContainerStyle={styles.chipList}
        renderItem={({ item }) => {
          const active = item.code === selectedLanguage;
          const labelKey = `label_${language}` as keyof typeof item;
          const label = (item as any)[labelKey] || item.label_en;
          return (
            <TouchableOpacity
              style={[styles.chip, { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : colors.surface }]}
              onPress={() => setSelectedLanguage(active ? '' : item.code)}
            >
              <Text style={[styles.chipText, { color: active ? '#fff' : colors.text }]} numberOfLines={1}>
                {item.code === '' ? label : `🗣 ${label}`}
              </Text>
            </TouchableOpacity>
          );
        }}
      />

      {/* City dropdown */}
      {showCityFilter && (
        <FlatList
          data={cityFilterOptions}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => item}
          style={styles.chipRow}
          contentContainerStyle={styles.chipList}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.chip, { borderColor: item === selectedCity ? colors.primary : colors.border, backgroundColor: item === selectedCity ? colors.primary : colors.surface }]}
              onPress={() => { setSelectedCity(item); setShowCityFilter(false); }}
            >
              <Text style={[styles.chipText, { color: item === selectedCity ? '#fff' : colors.text }]}>{item}</Text>
            </TouchableOpacity>
          )}
        />
      )}

      {/* Provider list */}
      {loading ? (
        <View style={styles.list}>
          {[1, 2, 3].map((i) => <ProviderCardSkeleton key={i} />)}
        </View>
      ) : (
        <FlatList
          data={providers}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          ListHeaderComponent={
            !search && !selectedCategory && !selectedCity && popularProviders.length > 0 ? (
              <View style={styles.popularSection}>
                <Text style={[styles.popularTitle, { color: colors.text }]}>
                  {(t('providers.popularInCity.title') || 'Popular in {city}').replace('{city}', user?.city || '')}
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
                  {popularProviders.map((p) => (
                    <View key={p.id} style={{ width: POPULAR_CARD_WIDTH, marginRight: 12 }}>
                      <ProviderCard
                        provider={p}
                        onPress={() => router.push(`/(tabs)/providers/${p.id}`)}
                        compact
                      />
                    </View>
                  ))}
                </ScrollView>
              </View>
            ) : null
          }
          ListEmptyComponent={
            <EmptyState
              emoji="🔍"
              title={t('providers.empty') || 'No providers found'}
              subtitle={t('providers.emptySubtitle') || 'Try different search criteria'}
            />
          }
          renderItem={({ item }) => (
            <ProviderCard
              provider={item}
              onPress={() => router.push(`/(tabs)/providers/${item.id}`)}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
  },
  title: { fontSize: 24, fontWeight: '800' },
  searchRow: { paddingHorizontal: 16, marginBottom: 12 },
  chipRow: { flexGrow: 0, flexShrink: 0 },
  chipList: { paddingHorizontal: 16, paddingBottom: 8 },
  chip: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: borderRadius.full,
    borderWidth: 1, marginRight: 8, flexShrink: 0,
  },
  chipText: { fontSize: 14, fontWeight: '500' },
  filterRow: {
    flexGrow: 0,
    flexShrink: 0,
    paddingBottom: 8,
  },
  filterRowContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 8,
  },
  cityBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: borderRadius.full,
    borderWidth: 1, flexShrink: 1,
  },
  clearCityBtn: {
    width: 30,
    height: 30,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  cityBtnText: { fontSize: 13, flexShrink: 1 },
  sortRow: {
    flexDirection: 'row', gap: 6,
  },
  sortBtn: {
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: borderRadius.full,
  },
  filterChip: {
    paddingHorizontal: 10, paddingVertical: 7, borderRadius: borderRadius.full,
    borderWidth: 1,
  },
  list: { paddingHorizontal: 16, paddingBottom: 16, flexGrow: 1 },
  popularSection: { marginBottom: 8 },
  popularTitle: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
});
