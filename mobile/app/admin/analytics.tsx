import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { borderRadius, shadows, spacing } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import { EmptyState } from '@/components/layout/EmptyState';

type Period = 'week' | 'month' | 'year';

interface BarItem {
  label: string;
  count: number;
}

interface TopProvider {
  id: string;
  title: string;
  reviews_count: number;
  rating: number;
}

interface AnalyticsData {
  userRegistrations: BarItem[];
  requestsByCategory: BarItem[];
  providersByCity: BarItem[];
  ratingsDistribution: BarItem[];
  topProviders: TopProvider[];
}

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getStartDate(period: Period): string {
  const now = new Date();
  let daysBack = 7;
  if (period === 'month') daysBack = 30;
  if (period === 'year') daysBack = 365;
  const start = new Date(now.getTime() - daysBack * 24 * 60 * 60 * 1000);
  return start.toISOString();
}

function groupUsersByPeriod(
  users: { created_at: string }[],
  period: Period,
): BarItem[] {
  if (period === 'week') {
    const counts: Record<number, number> = {};
    for (let i = 0; i < 7; i++) counts[i] = 0;
    users.forEach((u) => {
      const d = new Date(u.created_at);
      const day = (d.getDay() + 6) % 7; // Mon=0, Sun=6
      counts[day] = (counts[day] || 0) + 1;
    });
    return DAY_LABELS.map((label, i) => ({ label, count: counts[i] || 0 }));
  }

  if (period === 'month') {
    const counts: Record<number, number> = {};
    for (let i = 1; i <= 30; i++) counts[i] = 0;
    const now = new Date();
    users.forEach((u) => {
      const d = new Date(u.created_at);
      const diffDays = Math.floor((now.getTime() - d.getTime()) / (24 * 60 * 60 * 1000));
      const dayIndex = 30 - diffDays;
      if (dayIndex >= 1 && dayIndex <= 30) {
        counts[dayIndex] = (counts[dayIndex] || 0) + 1;
      }
    });
    // Show every 3rd day label to avoid clutter
    return Array.from({ length: 30 }, (_, i) => ({
      label: (i + 1) % 3 === 0 ? String(i + 1) : '',
      count: counts[i + 1] || 0,
    }));
  }

  // year: group by month
  const counts: Record<number, number> = {};
  for (let i = 0; i < 12; i++) counts[i] = 0;
  users.forEach((u) => {
    const d = new Date(u.created_at);
    counts[d.getMonth()] = (counts[d.getMonth()] || 0) + 1;
  });
  return MONTH_LABELS.map((label, i) => ({ label, count: counts[i] || 0 }));
}

function countByField(items: Record<string, any>[], field: string): BarItem[] {
  const counts: Record<string, number> = {};
  items.forEach((item) => {
    const val = item[field] || '';
    counts[val] = (counts[val] || 0) + 1;
  });
  return Object.entries(counts)
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);
}

export default function AdminAnalyticsScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [period, setPeriod] = useState<Period>('month');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<AnalyticsData>({
    userRegistrations: [],
    requestsByCategory: [],
    providersByCity: [],
    ratingsDistribution: [],
    topProviders: [],
  });

  const fetchData = useCallback(async (p: Period) => {
    const startDate = getStartDate(p);

    const [usersRes, requestsRes, providerCitiesRes, reviewsRes, topProvidersRes, categoriesRes] =
      await Promise.all([
        supabase
          .from('users')
          .select('created_at')
          .gte('created_at', startDate)
          .order('created_at'),
        supabase
          .from('requests')
          .select('created_at, status, category')
          .gte('created_at', startDate),
        supabase.from('providers').select('city'),
        supabase
          .from('reviews')
          .select('rating')
          .gte('created_at', startDate),
        supabase
          .from('providers')
          .select('id, title, reviews_count, rating')
          .order('reviews_count', { ascending: false })
          .limit(10),
        supabase.from('categories').select('name_uk, slug'),
      ]);

    const users = usersRes.data || [];
    const requests = requestsRes.data || [];
    const providerCities = providerCitiesRes.data || [];
    const reviews = reviewsRes.data || [];
    const topProviders = (topProvidersRes.data || []) as TopProvider[];
    const categories = categoriesRes.data || [];

    // Build category slug -> name mapping
    const categoryMap: Record<string, string> = {};
    categories.forEach((cat: { name_uk: string; slug: string }) => {
      categoryMap[cat.slug] = cat.name_uk;
    });

    // 1. User registrations grouped by period
    const userRegistrations = groupUsersByPeriod(users, p);

    // 2. Requests by category (top 8)
    const rawRequestsByCategory = countByField(requests, 'category');
    const requestsByCategory = rawRequestsByCategory.slice(0, 8).map((item) => ({
      label: categoryMap[item.label] || item.label || t('admin.analytics.other'),
      count: item.count,
    }));

    // 3. Providers by city (top 10)
    const rawProvidersByCity = countByField(providerCities, 'city');
    const providersByCity = rawProvidersByCity.slice(0, 10).map((item) => ({
      label: item.label || t('admin.analytics.notSpecified'),
      count: item.count,
    }));

    // 4. Ratings distribution (1-5)
    const ratingCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    reviews.forEach((r: { rating: number }) => {
      const rating = Math.round(r.rating);
      if (rating >= 1 && rating <= 5) {
        ratingCounts[rating] = (ratingCounts[rating] || 0) + 1;
      }
    });
    const ratingsDistribution: BarItem[] = [1, 2, 3, 4, 5].map((r) => ({
      label: `${r}\u2605`,
      count: ratingCounts[r] || 0,
    }));

    setData({
      userRegistrations,
      requestsByCategory,
      providersByCity,
      ratingsDistribution,
      topProviders,
    });

    setLoading(false);
  }, [t]);

  useEffect(() => {
    setLoading(true);
    fetchData(period);
  }, [period, fetchData]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchData(period);
    setRefreshing(false);
  }

  if (loading) return <LoadingScreen />;

  const maxUserReg = Math.max(...data.userRegistrations.map((d) => d.count), 1);
  const maxRequestCat = Math.max(...data.requestsByCategory.map((d) => d.count), 1);
  const maxProviderCity = Math.max(...data.providersByCity.map((d) => d.count), 1);
  const maxRating = Math.max(...data.ratingsDistribution.map((d) => d.count), 1);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {t('admin.analytics.title') || 'Analytics'}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {/* Period Chips */}
        <View style={styles.chipRow}>
          {(['week', 'month', 'year'] as Period[]).map((p) => (
            <TouchableOpacity
              key={p}
              style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.borderLight }, period === p && { backgroundColor: colors.primary, borderColor: colors.primary }]}
              onPress={() => setPeriod(p)}
            >
              <Text style={[styles.chipText, { color: colors.textSecondary }, period === p && { color: '#ffffff' }]}>
                {t(`admin.analytics.${p}`) || p}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* 1. User Registration Timeline - Vertical Bar Chart */}
        <View style={[styles.chartCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>
            {t('admin.analytics.userRegistration') || 'User Registrations'}
          </Text>
          {data.userRegistrations.every((d) => d.count === 0) ? (
            <Text style={[styles.noDataText, { color: colors.textMuted }]}>
              {t('admin.analytics.noDataForPeriod') || 'No data for this period'}
            </Text>
          ) : (
            <View style={styles.chartContainer}>
              {data.userRegistrations.map((item, idx) => (
                <View key={`${item.label}-${idx}`} style={styles.barWrapper}>
                  <Text style={[styles.barAmount, { color: colors.textSecondary }]}>
                    {item.count > 0 ? item.count : ''}
                  </Text>
                  <View style={[styles.barTrack, { backgroundColor: colors.borderLight }]}>
                    <View
                      style={[
                        styles.bar,
                        {
                          height: `${(item.count / maxUserReg) * 100}%`,
                          backgroundColor: colors.primary,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.barLabel, { color: colors.textMuted }]}>{item.label}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* 2. Requests by Category - Horizontal Bar Chart */}
        <View style={[styles.chartCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>
            {t('admin.analytics.requestsByCategory') || 'Requests by Category'}
          </Text>
          {data.requestsByCategory.length === 0 ? (
            <Text style={[styles.noDataText, { color: colors.textMuted }]}>
              {t('admin.analytics.noData') || 'No data'}
            </Text>
          ) : (
            data.requestsByCategory.map((item, idx) => (
              <View key={`${item.label}-${idx}`} style={styles.hBarRow}>
                <Text style={[styles.hBarLabel, { color: colors.text }]} numberOfLines={1}>
                  {item.label}
                </Text>
                <View style={[styles.hBarTrack, { backgroundColor: colors.borderLight }]}>
                  <View
                    style={[
                      styles.hBar,
                      {
                        width: `${(item.count / maxRequestCat) * 100}%`,
                        backgroundColor: colors.accent,
                      },
                    ]}
                  />
                </View>
                <Text style={[styles.hBarCount, { color: colors.textSecondary }]}>{item.count}</Text>
              </View>
            ))
          )}
        </View>

        {/* 3. Providers by City - Horizontal Bar Chart */}
        <View style={[styles.chartCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>
            {t('admin.analytics.providersByCities') || 'Providers by City'}
          </Text>
          {data.providersByCity.length === 0 ? (
            <Text style={[styles.noDataText, { color: colors.textMuted }]}>
              {t('admin.analytics.noProviders') || 'No providers'}
            </Text>
          ) : (
            data.providersByCity.map((item, idx) => (
              <View key={`${item.label}-${idx}`} style={styles.hBarRow}>
                <Text style={[styles.hBarLabel, { color: colors.text }]} numberOfLines={1}>
                  {item.label}
                </Text>
                <View style={[styles.hBarTrack, { backgroundColor: colors.borderLight }]}>
                  <View
                    style={[
                      styles.hBar,
                      {
                        width: `${(item.count / maxProviderCity) * 100}%`,
                        backgroundColor: colors.info,
                      },
                    ]}
                  />
                </View>
                <Text style={[styles.hBarCount, { color: colors.textSecondary }]}>{item.count}</Text>
              </View>
            ))
          )}
        </View>

        {/* 4. Ratings Distribution - Vertical Bar Chart */}
        <View style={[styles.chartCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>
            {t('admin.analytics.ratingsDistribution') || 'Ratings Distribution'}
          </Text>
          {data.ratingsDistribution.every((d) => d.count === 0) ? (
            <Text style={[styles.noDataText, { color: colors.textMuted }]}>
              {t('admin.analytics.noDataForPeriod') || 'No data for this period'}
            </Text>
          ) : (
            <View style={styles.chartContainer}>
              {data.ratingsDistribution.map((item) => (
                <View key={item.label} style={styles.barWrapper}>
                  <Text style={[styles.barAmount, { color: colors.textSecondary }]}>
                    {item.count > 0 ? item.count : ''}
                  </Text>
                  <View style={[styles.barTrack, { backgroundColor: colors.borderLight }]}>
                    <View
                      style={[
                        styles.bar,
                        {
                          height: `${(item.count / maxRating) * 100}%`,
                          backgroundColor: colors.warning,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.barLabel, { color: colors.textMuted }]}>{item.label}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* 5. Top 10 Providers - Table */}
        <View style={[styles.chartCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>
            {t('admin.analytics.topProviders') || 'Top 10 Providers'}
          </Text>
          {data.topProviders.length === 0 ? (
            <Text style={[styles.noDataText, { color: colors.textMuted }]}>
              {t('admin.analytics.noProviders') || 'No providers'}
            </Text>
          ) : (
            <>
              {/* Table Header */}
              <View style={[styles.tableHeader, { borderBottomColor: colors.border }]}>
                <Text style={[styles.tableHeaderRank, { color: colors.textMuted }]}>#</Text>
                <Text style={[styles.tableHeaderCell, { flex: 1, color: colors.textMuted }]}>
                  {t('admin.analytics.name') || 'Name'}
                </Text>
                <Text style={[styles.tableHeaderCell, styles.tableHeaderRight, { color: colors.textMuted }]}>
                  {t('admin.analytics.reviews') || 'Reviews'}
                </Text>
                <Text style={[styles.tableHeaderCell, styles.tableHeaderRight, { color: colors.textMuted }]}>
                  {t('admin.analytics.rating') || 'Rating'}
                </Text>
              </View>

              {/* Table Rows */}
              {data.topProviders.map((provider, idx) => (
                <View
                  key={provider.id}
                  style={[
                    styles.tableRow,
                    { backgroundColor: idx % 2 === 0 ? colors.surface : colors.borderLight },
                  ]}
                >
                  <Text style={[styles.tableRank, { color: colors.textMuted }]}>{idx + 1}</Text>
                  <Text style={[styles.tableTitle, { color: colors.text }]} numberOfLines={1}>
                    {provider.title}
                  </Text>
                  <Text style={[styles.tableValue, { color: colors.textSecondary }]}>{provider.reviews_count}</Text>
                  <Text style={[styles.tableRating, { color: colors.warning }]}>
                    {provider.rating?.toFixed(1) || '0.0'} {'\u2605'}
                  </Text>
                </View>
              ))}
            </>
          )}
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>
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
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },

  // Period chips
  chipRow: {
    flexDirection: 'row',
    marginBottom: 16,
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

  // Chart card
  chartCard: {
    borderRadius: borderRadius.xl,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    ...shadows.sm,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 16,
  },
  noDataText: {
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 24,
  },

  // Vertical bar chart
  chartContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 140,
    gap: 2,
    paddingTop: 20,
  },
  barWrapper: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
  },
  barAmount: {
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 4,
  },
  barTrack: {
    flex: 1,
    width: '65%',
    borderRadius: borderRadius.sm,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  bar: {
    width: '100%',
    borderRadius: borderRadius.sm,
    minHeight: 2,
  },
  barLabel: {
    fontSize: 9,
    marginTop: 4,
    textAlign: 'center',
  },

  // Horizontal bar chart
  hBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  hBarLabel: {
    width: 90,
    fontSize: 13,
    fontWeight: '500',
    marginRight: 10,
  },
  hBarTrack: {
    flex: 1,
    height: 22,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
  },
  hBar: {
    height: '100%',
    borderRadius: borderRadius.md,
    minWidth: 4,
  },
  hBarCount: {
    width: 40,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'right',
    marginLeft: 8,
  },

  // Top providers table
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 4,
  },
  tableHeaderRank: {
    width: 28,
    fontSize: 12,
    fontWeight: '700',
  },
  tableHeaderCell: {
    fontSize: 12,
    fontWeight: '700',
  },
  tableHeaderRight: {
    width: 60,
    textAlign: 'right',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: borderRadius.md,
  },
  tableRank: {
    width: 28,
    fontSize: 14,
    fontWeight: '700',
  },
  tableTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  tableValue: {
    width: 60,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'right',
  },
  tableRating: {
    width: 60,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'right',
  },
});
