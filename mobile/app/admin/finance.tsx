import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { borderRadius, shadows, spacing } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

type Period = 'week' | 'month' | 'quarter' | 'year';

interface Booking {
  id: string;
  provider_id: string;
  status: string;
  total_price: number | null;
  created_at: string;
  providers: { id: string; title: string; category_id: string | null } | null;
}

interface Category {
  id: string;
  name_uk: string;
  slug: string;
}

interface Summary {
  totalBookings: number;
  completedBookings: number;
  revenue: number;
  avgCheck: number;
}

interface StatusBreakdown {
  status: string;
  count: number;
  color: string;
}

interface CategoryRevenue {
  name: string;
  revenue: number;
}

interface TopEarner {
  title: string;
  revenue: number;
  bookings: number;
  avgCheck: number;
}

interface MonthlyRevenue {
  label: string;
  amount: number;
}

function formatCurrency(amount: number): string {
  return `${amount.toFixed(2)} €`;
}

function getStartDate(period: Period): string {
  const now = new Date();
  const days = period === 'week' ? 7 : period === 'month' ? 30 : period === 'quarter' ? 90 : 365;
  const start = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  return start.toISOString();
}

function getStatusColor(status: string): string {
  switch (status) {
    case 'pending': return '#F59E0B';
    case 'confirmed': return '#6c8aff';
    case 'completed': return '#22c55e';
    case 'cancelled': return '#EF4444';
    default: return '#9ca3af';
  }
}

export default function AdminFinanceScreen() {
  const { colors } = useTheme();
  const { t, language } = useTranslation();
  const locale = ({ uk: 'uk-UA', de: 'de-DE', ru: 'ru-RU', en: 'en-US' } as Record<string, string>)[language] || 'en-US';
  const [period, setPeriod] = useState<Period>('month');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    const startDate = getStartDate(period);

    const [bookingsRes, catsRes] = await Promise.all([
      supabase
        .from('bookings')
        .select('id, provider_id, status, total_price, created_at, providers(id, title, category_id)')
        .gte('created_at', startDate)
        .order('created_at'),
      supabase.from('categories').select('id, name_uk, slug'),
    ]);

    if (bookingsRes.data) setBookings(bookingsRes.data as unknown as Booking[]);
    if (catsRes.data) setCategories(catsRes.data as unknown as Category[]);
    setLoading(false);
  }, [period]);

  useEffect(() => {
    setLoading(true);
    fetchData();
  }, [fetchData]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }

  // Computed: Summary
  const summary: Summary = (() => {
    const completed = bookings.filter((b) => b.status === 'completed');
    const revenue = completed.reduce((sum, b) => sum + (b.total_price || 0), 0);
    const completedCount = completed.length;
    return {
      totalBookings: bookings.length,
      completedBookings: completedCount,
      revenue,
      avgCheck: completedCount > 0 ? revenue / completedCount : 0,
    };
  })();

  // Computed: Status breakdown
  const statusBreakdown: StatusBreakdown[] = (() => {
    const map: Record<string, number> = {};
    bookings.forEach((b) => {
      map[b.status] = (map[b.status] || 0) + 1;
    });
    return Object.entries(map).map(([status, count]) => ({
      status,
      count,
      color: getStatusColor(status),
    }));
  })();

  // Computed: Category revenue
  const categoryRevenue: CategoryRevenue[] = (() => {
    const completed = bookings.filter((b) => b.status === 'completed');
    const map: Record<string, number> = {};
    completed.forEach((b) => {
      const catId = b.providers?.category_id;
      if (catId) {
        map[catId] = (map[catId] || 0) + (b.total_price || 0);
      }
    });
    return Object.entries(map)
      .map(([catId, revenue]) => {
        const cat = categories.find((c) => c.id === catId);
        return { name: cat?.name_uk || catId, revenue };
      })
      .sort((a, b) => b.revenue - a.revenue);
  })();

  // Computed: Top earners
  const topEarners: TopEarner[] = (() => {
    const completed = bookings.filter((b) => b.status === 'completed');
    const map: Record<string, { title: string; revenue: number; bookings: number }> = {};
    completed.forEach((b) => {
      const provId = b.provider_id;
      const title = b.providers?.title || provId;
      if (!map[provId]) {
        map[provId] = { title, revenue: 0, bookings: 0 };
      }
      map[provId].revenue += b.total_price || 0;
      map[provId].bookings += 1;
    });
    return Object.values(map)
      .map((e) => ({ ...e, avgCheck: e.bookings > 0 ? e.revenue / e.bookings : 0 }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);
  })();

  // Computed: Monthly/daily revenue for chart
  const monthlyRevenue: MonthlyRevenue[] = (() => {
    const completed = bookings.filter((b) => b.status === 'completed');
    const useDay = period === 'week' || period === 'month';
    const map: Record<string, number> = {};

    completed.forEach((b) => {
      const d = new Date(b.created_at);
      let key: string;
      if (useDay) {
        key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      } else {
        key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      }
      map[key] = (map[key] || 0) + (b.total_price || 0);
    });

    // Build ordered entries
    const now = new Date();
    const entries: MonthlyRevenue[] = [];

    if (useDay) {
      const days = period === 'week' ? 7 : 30;
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const label = `${d.getDate()}.${d.getMonth() + 1}`;
        entries.push({ label, amount: map[key] || 0 });
      }
    } else {
      const months = period === 'quarter' ? 3 : 12;
      for (let i = months - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString(locale, { month: 'short' });
        entries.push({ label, amount: map[key] || 0 });
      }
    }

    return entries;
  })();

  const maxRevenue = Math.max(...monthlyRevenue.map((d) => d.amount), 1);
  const totalStatusCount = statusBreakdown.reduce((s, b) => s + b.count, 0);
  const maxCategoryRevenue = Math.max(...categoryRevenue.map((c) => c.revenue), 1);

  // Status labels
  function getStatusLabel(status: string): string {
    switch (status) {
      case 'pending': return t('admin.finance.statusPending') || 'Pending';
      case 'confirmed': return t('admin.finance.statusConfirmed') || 'Confirmed';
      case 'completed': return t('admin.finance.statusCompleted') || 'Completed';
      case 'cancelled': return t('admin.finance.statusCancelled') || 'Cancelled';
      default: return status;
    }
  }

  // Export CSV
  async function handleExportCSV() {
    if (bookings.length === 0) {
      Alert.alert(t('admin.finance.noDataForExport') || 'No data to export');
      return;
    }

    try {
      const header = 'ID,Provider,Date,Status,Price (EUR)';
      const rows = bookings.map((b) => {
        const provTitle = (b.providers?.title || '').replace(/,/g, ';');
        const date = new Date(b.created_at).toLocaleDateString(locale);
        const price = (b.total_price || 0).toFixed(2);
        return `${b.id},${provTitle},${date},${b.status},${price}`;
      });
      const csvString = [header, ...rows].join('\n');
      await Clipboard.setStringAsync(csvString);
      Alert.alert(t('admin.finance.exportCSV') || 'Export CSV', 'Copied to clipboard');
    } catch {
      Alert.alert(t('admin.finance.exportError') || 'Export error');
    }
  }

  const periods: { key: Period; label: string }[] = [
    { key: 'week', label: t('admin.finance.week') || 'Week' },
    { key: 'month', label: t('admin.finance.month') || 'Month' },
    { key: 'quarter', label: t('admin.finance.quarter') || 'Quarter' },
    { key: 'year', label: t('admin.finance.year') || 'Year' },
  ];

  if (loading) return <LoadingScreen />;

  const hasData = bookings.length > 0;

  // Show only a subset of bar labels to avoid crowding for week/month
  const barStep = period === 'month' ? 5 : 1;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t('admin.finance.title') || 'Financial Reports'}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Period filter chips */}
        <View style={styles.chipRow}>
          {periods.map((p) => {
            const active = p.key === period;
            return (
              <TouchableOpacity
                key={p.key}
                style={[styles.chip, { borderColor: colors.border, backgroundColor: colors.surface }, active && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                onPress={() => setPeriod(p.key)}
              >
                <Text style={[styles.chipText, { color: colors.textSecondary }, active && { color: '#fff' }]}>{p.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {!hasData ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="document-text-outline" size={48} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>{t('admin.finance.noDataForPeriod') || 'No data for this period'}</Text>
            <Text style={[styles.emptySubtitle, { color: colors.textMuted }]}>{t('admin.finance.noData') || 'No data'}</Text>
          </View>
        ) : (
          <>
            {/* Summary cards — 2x2 grid */}
            <View style={styles.summaryGrid}>
              <View style={[styles.summaryCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <View style={[styles.summaryIcon, { backgroundColor: colors.infoBg }]}>
                  <Ionicons name="receipt-outline" size={20} color={colors.info} />
                </View>
                <Text style={[styles.summaryValue, { color: colors.text }]}>{summary.totalBookings}</Text>
                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>{t('admin.finance.totalBookings') || 'Total Bookings'}</Text>
              </View>

              <View style={[styles.summaryCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <View style={[styles.summaryIcon, { backgroundColor: colors.successBg }]}>
                  <Ionicons name="checkmark-circle-outline" size={20} color={colors.success} />
                </View>
                <Text style={[styles.summaryValue, { color: colors.text }]}>{summary.completedBookings}</Text>
                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>{t('admin.finance.completed') || 'Completed'}</Text>
              </View>

              <View style={[styles.summaryCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <View style={[styles.summaryIcon, { backgroundColor: colors.infoBg }]}>
                  <Ionicons name="wallet-outline" size={20} color={colors.primary} />
                </View>
                <Text style={[styles.summaryValue, { color: colors.text }]}>{formatCurrency(summary.revenue)}</Text>
                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>{t('admin.finance.revenue') || 'Revenue'}</Text>
              </View>

              <View style={[styles.summaryCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <View style={[styles.summaryIcon, { backgroundColor: colors.successBg }]}>
                  <Ionicons name="calculator-outline" size={20} color={colors.accent} />
                </View>
                <Text style={[styles.summaryValue, { color: colors.text }]}>{formatCurrency(summary.avgCheck)}</Text>
                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>{t('admin.finance.avgCheck') || 'Avg Order'}</Text>
              </View>
            </View>

            {/* Revenue bar chart */}
            <View style={[styles.chartCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              <Text style={[styles.chartTitle, { color: colors.text }]}>{t('admin.finance.revenueByPeriod') || 'Revenue by Period'}</Text>
              <View style={styles.chartContainer}>
                {monthlyRevenue.map((item, idx) => (
                  <View key={`${item.label}-${idx}`} style={styles.barWrapper}>
                    <Text style={[styles.barAmount, { color: colors.textMuted }]}>
                      {item.amount > 0 ? `${Math.round(item.amount)}` : ''}
                    </Text>
                    <View style={[styles.barTrack, { backgroundColor: colors.borderLight }]}>
                      <View
                        style={[
                          styles.bar,
                          { height: `${Math.max((item.amount / maxRevenue) * 100, 4)}%`, backgroundColor: colors.primary },
                        ]}
                      />
                    </View>
                    <Text style={[styles.barLabel, { color: colors.textMuted }]}>
                      {idx % barStep === 0 ? item.label : ''}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Status breakdown — horizontal stacked bar */}
            {statusBreakdown.length > 0 && (
              <View style={[styles.chartCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <Text style={[styles.chartTitle, { color: colors.text }]}>{t('admin.finance.bookingStatuses') || 'Booking Statuses'}</Text>

                <View style={styles.stackedBarContainer}>
                  {statusBreakdown.map((s) => (
                    <View
                      key={s.status}
                      style={[
                        styles.stackedSegment,
                        {
                          backgroundColor: s.color,
                          flex: s.count / totalStatusCount,
                        },
                      ]}
                    />
                  ))}
                </View>

                <View style={styles.legendContainer}>
                  {statusBreakdown.map((s) => (
                    <View key={s.status} style={styles.legendItem}>
                      <View style={[styles.legendDot, { backgroundColor: s.color }]} />
                      <Text style={[styles.legendText, { color: colors.textSecondary }]}>{getStatusLabel(s.status)}</Text>
                      <Text style={[styles.legendCount, { color: colors.textMuted }]}>{s.count}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Revenue by Category — horizontal bars */}
            {categoryRevenue.length > 0 && (
              <View style={[styles.chartCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <Text style={[styles.chartTitle, { color: colors.text }]}>{t('admin.finance.revenueByCategory') || 'Revenue by Category'}</Text>
                {categoryRevenue.map((cat) => (
                  <View key={cat.name} style={styles.catBarRow}>
                    <Text style={[styles.catBarName, { color: colors.text }]} numberOfLines={1}>{cat.name}</Text>
                    <View style={[styles.catBarTrack, { backgroundColor: colors.borderLight }]}>
                      <View
                        style={[
                          styles.catBar,
                          { width: `${Math.max((cat.revenue / maxCategoryRevenue) * 100, 4)}%`, backgroundColor: colors.accent },
                        ]}
                      />
                    </View>
                    <Text style={[styles.catBarValue, { color: colors.text }]}>{Math.round(cat.revenue)} €</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Top 10 Earners */}
            {topEarners.length > 0 && (
              <View style={[styles.chartCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <Text style={[styles.chartTitle, { color: colors.text }]}>{t('admin.finance.topProvidersByRevenue') || 'Top Providers by Revenue'}</Text>
                {topEarners.map((earner, idx) => (
                  <View
                    key={`${earner.title}-${idx}`}
                    style={[
                      styles.earnerRow,
                      idx % 2 === 1 && { backgroundColor: colors.borderLight },
                    ]}
                  >
                    <Text style={[styles.earnerRank, { color: colors.primary }]}>#{idx + 1}</Text>
                    <View style={styles.earnerInfo}>
                      <Text style={[styles.earnerTitle, { color: colors.text }]} numberOfLines={1}>{earner.title}</Text>
                      <Text style={[styles.earnerMeta, { color: colors.textMuted }]}>
                        {t('admin.finance.bookings') || 'Bookings'}: {earner.bookings} · {t('admin.finance.avgCheckShort') || 'Avg'}: {formatCurrency(earner.avgCheck)}
                      </Text>
                    </View>
                    <Text style={[styles.earnerRevenue, { color: colors.success }]}>{formatCurrency(earner.revenue)}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Export CSV button */}
            <View style={styles.exportContainer}>
              <Button
                title={t('admin.finance.exportCSV') || 'Export CSV'}
                onPress={handleExportCSV}
                variant="outline"
                icon={<Ionicons name="clipboard-outline" size={18} color={colors.primary} />}
              />
            </View>
          </>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  content: { paddingHorizontal: 16 },

  // Period chips
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 16,
    marginBottom: 16,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: borderRadius.full,
    borderWidth: 1,
  },
  chipText: { fontSize: 13, fontWeight: '600' },

  // Empty state
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    marginTop: 4,
  },

  // Summary grid (2x2)
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  summaryCard: {
    flexGrow: 1,
    flexBasis: '46%',
    borderRadius: borderRadius.xl,
    padding: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
  summaryIcon: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  summaryValue: { fontSize: 20, fontWeight: '800' },
  summaryLabel: { fontSize: 12, marginTop: 2, textAlign: 'center' },

  // Chart card
  chartCard: {
    borderRadius: borderRadius.xl,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
  },
  chartTitle: { fontSize: 16, fontWeight: '700', marginBottom: 16 },

  // Revenue bar chart
  chartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 120,
  },
  barWrapper: { flex: 1, alignItems: 'center' },
  barAmount: { fontSize: 10, marginBottom: 4, fontWeight: '600' },
  barTrack: {
    width: 28,
    height: 100,
    borderRadius: borderRadius.sm,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  bar: {
    width: '100%',
    borderRadius: borderRadius.sm,
  },
  barLabel: { fontSize: 10, marginTop: 4, fontWeight: '500' },

  // Status stacked bar
  stackedBarContainer: {
    flexDirection: 'row',
    height: 24,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    marginBottom: 12,
  },
  stackedSegment: {
    height: '100%',
  },
  legendContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: borderRadius.full,
  },
  legendText: { fontSize: 13, fontWeight: '500' },
  legendCount: { fontSize: 13, fontWeight: '600' },

  // Category horizontal bars
  catBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  catBarName: {
    width: 90,
    fontSize: 13,
    fontWeight: '500',
  },
  catBarTrack: {
    flex: 1,
    height: 16,
    borderRadius: borderRadius.sm,
    overflow: 'hidden',
    marginHorizontal: 8,
  },
  catBar: {
    height: '100%',
    borderRadius: borderRadius.sm,
  },
  catBarValue: {
    width: 70,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'right',
  },

  // Top earners
  earnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: borderRadius.md,
  },
  earnerRank: {
    width: 30,
    fontSize: 14,
    fontWeight: '700',
  },
  earnerInfo: {
    flex: 1,
    marginRight: 8,
  },
  earnerTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  earnerMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  earnerRevenue: {
    fontSize: 14,
    fontWeight: '700',
  },

  // Export
  exportContainer: {
    marginTop: 4,
    alignItems: 'center',
  },
});
