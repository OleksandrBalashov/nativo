import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  RefreshControl, TouchableOpacity, Dimensions, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { borderRadius, shadows } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { ProviderCard } from '@/components/cards/ProviderCard';
import { RequestCard } from '@/components/cards/RequestCard';
import { CategoryCard } from '@/components/cards/CategoryCard';
import { SearchBar } from '@/components/SearchBar';
import { AIConcierge } from '@/components/AIConcierge';
import type { Category, ProviderWithUser, RequestWithRelations } from '@/lib/types';

const { width } = Dimensions.get('window');

export default function HomeScreen() {
  const { t, language } = useTranslation();
  const { user } = useAuth();
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [providers, setProviders] = useState<ProviderWithUser[]>([]);
  const [requests, setRequests] = useState<RequestWithRelations[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState({ providers: 0, requests: 0 });

  const fetchData = useCallback(async () => {
    const [catRes, provRes, reqRes, provCount, reqCount] = await Promise.all([
      supabase.from('categories').select('*').eq('is_active', true).order('sort_order'),
      supabase
        .from('providers')
        .select('*, users!providers_user_id_fkey(full_name, avatar_url, email), categories(slug, name_uk, name_de, name_ru, name_en, name_tr, name_pl, name_ar, name_ro)')
        .eq('is_active', true)
        .order('rating', { ascending: false })
        .limit(6),
      supabase
        .from('requests')
        .select('*, users!requests_user_id_fkey(full_name), categories(slug, name_uk, name_de, name_ru, name_en, name_tr, name_pl, name_ar, name_ro)')
        .eq('status', 'open')
        .order('created_at', { ascending: false })
        .limit(5),
      supabase.from('providers').select('*', { count: 'exact', head: true }).eq('is_active', true),
      supabase.from('requests').select('*', { count: 'exact', head: true }).eq('status', 'open'),
    ]);

    if (catRes.data) setCategories(catRes.data);
    if (provRes.data) setProviders(provRes.data as any);
    if (reqRes.data) setRequests(reqRes.data as any);
    setStats({
      providers: provCount.count || 0,
      requests: reqCount.count || 0,
    });
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }

  function handleSearch() {
    if (search.trim()) {
      router.push({ pathname: '/(tabs)/providers', params: { search: search.trim() } });
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <ScrollView
        keyboardDismissMode="on-drag"
        style={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero */}
        <View style={[styles.hero, { backgroundColor: colors.primary }]}>
          <Image source={require('@/assets/images/icon.png')} style={styles.heroLogo} />
          <Text style={styles.heroTitle}>Nativo</Text>
          <Text style={styles.heroSubtitle}>
            {t('home.hero.subtitle') || 'Find Ukrainian professionals in Germany'}
          </Text>
          <View style={styles.searchContainer}>
            <SearchBar
              value={search}
              onChangeText={setSearch}
              placeholder={t('home.hero.searchPlaceholder') || 'Search services...'}
              onSubmit={handleSearch}
            />
          </View>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Text style={[styles.statNumber, { color: colors.primary }]}>{stats.providers}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{t('home.stats.providers') || 'Providers'}</Text>
          </View>
          <View style={[styles.statCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Text style={[styles.statNumber, { color: colors.primary }]}>{stats.requests}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{t('home.stats.openRequests') || 'Open Requests'}</Text>
          </View>
        </View>

        {/* Categories */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('home.categories.title') || 'Categories'}</Text>
            <TouchableOpacity onPress={() => router.push('/categories')}>
              <Text style={styles.seeAll}>{t('common.seeAll') || 'See all'}</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalList}>
            {categories.slice(0, 8).map((item) => (
              <View key={String(item.id)} style={{ width: (width - 64) / 4, marginRight: 8 }}>
                <CategoryCard
                  category={item}
                  onPress={() => router.push({ pathname: '/(tabs)/providers', params: { category: String(item.id) } })}
                />
              </View>
            ))}
          </ScrollView>
        </View>

        {/* Top Providers */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('home.providers.title') || 'Top Providers'}</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/providers')}>
              <Text style={styles.seeAll}>{t('common.seeAll') || 'See all'}</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalList}>
            {providers.slice(0, 4).map((item) => (
              <View key={item.id} style={{ width: width * 0.75, marginRight: 12 }}>
                <ProviderCard
                  provider={item}
                  onPress={() => router.push(`/(tabs)/providers/${item.id}`)}
                  compact
                />
              </View>
            ))}
          </ScrollView>
        </View>

        {/* Recent Requests */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('home.requests.title') || 'Recent Requests'}</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/requests')}>
              <Text style={styles.seeAll}>{t('common.seeAll') || 'See all'}</Text>
            </TouchableOpacity>
          </View>
          {requests.map((req) => (
            <RequestCard
              key={req.id}
              request={req}
              onPress={() => router.push(`/(tabs)/requests/${req.id}`)}
            />
          ))}
        </View>

        {/* How It Works */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('home.howItWorks.title') || 'How It Works'}</Text>
          <View style={styles.stepsContainer}>
            {[
              { icon: 'search-outline' as const, title: t('home.howItWorks.step1Title') || 'Find', desc: t('home.howItWorks.step1Desc') || 'Search for the service you need' },
              { icon: 'chatbubbles-outline' as const, title: t('home.howItWorks.step2Title') || 'Connect', desc: t('home.howItWorks.step2Desc') || 'Chat with providers directly' },
              { icon: 'calendar-outline' as const, title: t('home.howItWorks.step3Title') || 'Book', desc: t('home.howItWorks.step3Desc') || 'Schedule and confirm the service' },
              { icon: 'star-outline' as const, title: t('home.howItWorks.step4Title') || 'Review', desc: t('home.howItWorks.step4Desc') || 'Leave feedback after completion' },
            ].map((step, i) => (
              <View key={i} style={[styles.stepCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <View style={[styles.stepIcon, { backgroundColor: `${colors.primary}15` }]}>
                  <Ionicons name={step.icon} size={24} color={colors.primary} />
                </View>
                <View style={styles.stepContent}>
                  <Text style={[styles.stepNumber, { color: colors.primary }]}>{i + 1}</Text>
                  <Text style={[styles.stepTitle, { color: colors.text }]}>{step.title}</Text>
                  <Text style={[styles.stepDesc, { color: colors.textSecondary }]}>{step.desc}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Safety & Guarantee */}
        <View style={[styles.section, styles.safetySection]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('home.safety.title') || 'Safety & Guarantee'}</Text>
          <View style={styles.safetyGrid}>
            {[
              { icon: 'shield-checkmark-outline' as const, text: t('home.safety.verified') || 'Verified Providers' },
              { icon: 'star-outline' as const, text: t('home.safety.reviews') || 'Real Reviews' },
              { icon: 'lock-closed-outline' as const, text: t('home.safety.secure') || 'Secure Payments' },
              { icon: 'headset-outline' as const, text: t('home.safety.support') || '24/7 Support' },
            ].map((item, i) => (
              <View key={i} style={[styles.safetyCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <Ionicons name={item.icon} size={28} color={colors.accent} />
                <Text style={[styles.safetyText, { color: colors.text }]}>{item.text}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Become Provider CTA */}
        {user && !user.is_provider && (
          <TouchableOpacity
            style={[styles.ctaBanner, shadows.md, { backgroundColor: colors.primary }]}
            onPress={() => router.push('/become-provider')}
            activeOpacity={0.8}
          >
            <Text style={styles.ctaEmoji}>💼</Text>
            <View style={styles.ctaContent}>
              <Text style={styles.ctaTitle}>
                {t('home.cta.becomeProvider') || 'Become a Provider'}
              </Text>
              <Text style={styles.ctaText}>
                {t('home.cta.description') || 'Start earning by offering your services'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color="#fff" />
          </TouchableOpacity>
        )}

        {/* Quick Request CTA */}
        <TouchableOpacity
          style={[styles.quickRequestBanner, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
          onPress={() => router.push('/requests/quick')}
          activeOpacity={0.8}
        >
          <Ionicons name="flash-outline" size={24} color={colors.accent} />
          <View style={styles.ctaContent}>
            <Text style={[styles.quickRequestTitle, { color: colors.text }]}>
              {t('home.quickRequest.title') || 'Need help fast?'}
            </Text>
            <Text style={[styles.quickRequestText, { color: colors.textSecondary }]}>
              {t('home.quickRequest.description') || 'Create a quick request in 30 seconds'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </TouchableOpacity>

        <View style={{ height: 24 }} />
      </ScrollView>
      {user && <AIConcierge />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { flex: 1 },
  hero: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  heroLogo: { width: 56, height: 56, borderRadius: 14, marginBottom: 10, alignSelf: 'center' },
  heroTitle: { fontSize: 28, fontWeight: '800', color: '#fff', textAlign: 'center' },
  heroSubtitle: { fontSize: 15, color: 'rgba(255,255,255,0.85)', textAlign: 'center', marginTop: 6 },
  searchContainer: { marginTop: 16 },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: -16,
    gap: 12,
  },
  statCard: {
    flex: 1,
    borderRadius: borderRadius.xl,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
  },
  statNumber: { fontSize: 24, fontWeight: '800' },
  statLabel: { fontSize: 12, marginTop: 4 },
  section: { marginTop: 24, paddingHorizontal: 16 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 20, fontWeight: '800' },
  seeAll: { fontSize: 14, fontWeight: '600' },
  horizontalList: { paddingRight: 16 },
  ctaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 24,
    borderRadius: borderRadius.xl,
    padding: 16,
  },
  ctaEmoji: { fontSize: 32, marginRight: 12 },
  ctaContent: { flex: 1 },
  ctaTitle: { fontSize: 16, fontWeight: '700', color: '#fff' },
  ctaText: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  stepsContainer: { gap: 12 },
  stepCard: {
    flexDirection: 'row', borderRadius: borderRadius.xl,
    padding: 16, borderWidth: 1, minHeight: 120,
  },
  stepIcon: {
    width: 48, height: 48, borderRadius: 24,
    alignItems: 'center', justifyContent: 'center', marginRight: 14,
  },
  stepContent: { flex: 1 },
  stepNumber: { fontSize: 11, fontWeight: '800', marginBottom: 2 },
  stepTitle: { fontSize: 16, fontWeight: '700' },
  stepDesc: { fontSize: 13, marginTop: 2, lineHeight: 18 },
  safetySection: { marginBottom: 8 },
  safetyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  safetyCard: {
    width: (width - 44) / 2, borderRadius: borderRadius.xl,
    padding: 16, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, minHeight: 128,
  },
  safetyText: { fontSize: 13, fontWeight: '600', marginTop: 8, textAlign: 'center' },
  quickRequestBanner: {
    flexDirection: 'row', alignItems: 'center',
    marginHorizontal: 16, marginTop: 16, borderRadius: borderRadius.xl, padding: 16,
    borderWidth: 1,
  },
  quickRequestTitle: { fontSize: 15, fontWeight: '700' },
  quickRequestText: { fontSize: 13, marginTop: 2 },
});
