import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, RefreshControl, TouchableOpacity, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { borderRadius, spacing, shadows } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { EmptyState } from '@/components/layout/EmptyState';
import { LoadingScreen } from '@/components/layout/LoadingScreen';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nativo.de';

type Period = 'this_month' | 'last_month' | 'all_time';

interface Transaction {
  id: string;
  total_price: number | null;
  service_description: string | null;
  booking_date: string;
  status: string;
  users?: { full_name: string | null } | null;
}

export default function EarningsScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { t, language } = useTranslation();
  const [period, setPeriod] = useState<Period>('this_month');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [pendingPayouts, setPendingPayouts] = useState(0);
  const [totalEarnings, setTotalEarnings] = useState(0);
  const [monthlyData, setMonthlyData] = useState<{ month: string; amount: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [connectStatus, setConnectStatus] = useState<{ connected: boolean; onboarding_complete: boolean } | null>(null);
  const [connectLoading, setConnectLoading] = useState(false);

  const fetchEarnings = useCallback(async () => {
    if (!user) return;

    // Get provider id
    const { data: prov } = await supabase
      .from('providers')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (!prov) {
      setTransactions([]);
      setLoading(false);
      return;
    }

    // Build date filter
    const now = new Date();
    let dateFrom: string | null = null;

    if (period === 'this_month') {
      dateFrom = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    } else if (period === 'last_month') {
      const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      dateFrom = lastMonth.toISOString();
    }

    // Fetch completed bookings
    let query = supabase
      .from('bookings')
      .select('id, total_price, service_description, booking_date, status, users!bookings_user_id_fkey(full_name)')
      .eq('provider_id', prov.id)
      .eq('status', 'completed')
      .order('booking_date', { ascending: false });

    if (dateFrom) {
      query = query.gte('booking_date', dateFrom);
      if (period === 'last_month') {
        const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0).toISOString();
        query = query.lte('booking_date', endOfLastMonth);
      }
    }

    const { data: completed } = await query;
    if (completed) {
      setTransactions(completed as Transaction[]);
      const total = completed.reduce((sum, b) => sum + (b.total_price || 0), 0);
      setTotalEarnings(total);
    }

    // Fetch pending payouts (confirmed but not yet completed)
    const { data: pending } = await supabase
      .from('bookings')
      .select('total_price')
      .eq('provider_id', prov.id)
      .eq('status', 'confirmed');

    if (pending) {
      const pendingTotal = pending.reduce((sum, b) => sum + (b.total_price || 0), 0);
      setPendingPayouts(pendingTotal);
    }

    // Build monthly data for chart (last 6 months)
    const { data: allCompleted } = await supabase
      .from('bookings')
      .select('total_price, booking_date')
      .eq('provider_id', prov.id)
      .eq('status', 'completed')
      .gte('booking_date', new Date(now.getFullYear(), now.getMonth() - 5, 1).toISOString())
      .order('booking_date', { ascending: true });

    if (allCompleted) {
      const monthMap: Record<string, number> = {};
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        monthMap[key] = 0;
      }
      allCompleted.forEach((b) => {
        const d = new Date(b.booking_date);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        if (monthMap[key] !== undefined) {
          monthMap[key] += b.total_price || 0;
        }
      });
      setMonthlyData(
        Object.entries(monthMap).map(([month, amount]) => ({ month, amount }))
      );
    }

    // Check Stripe Connect status
    try {
      const { data: { session: authSession } } = await supabase.auth.getSession();
      if (authSession?.access_token) {
        const connectRes = await fetch(`${API_URL}/api/stripe/connect`, {
          headers: { Authorization: `Bearer ${authSession.access_token}` },
        });
        if (connectRes.ok) {
          setConnectStatus(await connectRes.json());
        }
      }
    } catch {}

    setLoading(false);
  }, [user, period]);

  useEffect(() => { setLoading(true); fetchEarnings(); }, [fetchEarnings]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchEarnings();
    setRefreshing(false);
  }

  async function handleStripeConnect() {
    setConnectLoading(true);
    try {
      const { data: { session: authSession } } = await supabase.auth.getSession();
      if (!authSession?.access_token) throw new Error('Not authenticated');

      const res = await fetch(`${API_URL}/api/stripe/connect`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authSession.access_token}`,
        },
      });

      const data = await res.json();
      if (data.url) {
        await WebBrowser.openBrowserAsync(data.url);
        // Refresh after returning
        setLoading(true);
        fetchEarnings();
      } else {
        throw new Error(data.error || 'Failed to create connect account');
      }
    } catch (err: any) {
      Alert.alert(t('common.error') || 'Error', err.message || 'Failed to set up Stripe Connect');
    }
    setConnectLoading(false);
  }

  function formatCurrency(amount: number): string {
    return `${amount.toFixed(2)} \u20AC`;
  }

  const locale = ({ uk: 'uk-UA', de: 'de-DE', ru: 'ru-RU', en: 'en-US' } as Record<string, string>)[language] || 'en-US';

  function formatDate(dateStr: string): string {
    const d = new Date(dateStr);
    return d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  function getMonthLabel(monthStr: string): string {
    const [year, month] = monthStr.split('-');
    const d = new Date(Number(year), Number(month) - 1);
    return d.toLocaleDateString(locale, { month: 'short' });
  }

  const periods: { key: Period; label: string }[] = [
    { key: 'this_month', label: t('earnings.thisMonth') || 'This month' },
    { key: 'last_month', label: t('earnings.lastMonth') || 'Last month' },
    { key: 'all_time', label: t('earnings.allTime') || 'All time' },
  ];

  const maxMonthly = Math.max(...monthlyData.map((d) => d.amount), 1);

  if (loading) return <LoadingScreen />;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t('earnings.title') || 'Earnings'}</Text>
        <View style={{ width: 40 }} />
      </View>

      <FlatList
        data={transactions}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        ListHeaderComponent={
          <>
            {/* Total Earnings Card */}
            <View style={[styles.totalCard, shadows.md]}>
              <Text style={styles.totalLabel}>{t('earnings.totalEarnings') || 'Total Earnings'}</Text>
              <Text style={styles.totalAmount}>{formatCurrency(totalEarnings)}</Text>
              <View style={styles.pendingRow}>
                <Ionicons name="time-outline" size={16} color={colors.warning} />
                <Text style={styles.pendingText}>
                  {t('earnings.pendingPayouts') || 'Pending payouts'}: {formatCurrency(pendingPayouts)}
                </Text>
              </View>
            </View>

            {/* Stripe Connect */}
            {connectStatus && !connectStatus.onboarding_complete && (
              <TouchableOpacity
                style={[styles.connectCard, shadows.sm, connectLoading && { opacity: 0.7 }]}
                onPress={handleStripeConnect}
                activeOpacity={0.8}
                disabled={connectLoading}
              >
                <View style={[styles.connectIcon, { backgroundColor: colors.surface }]}>
                  {connectLoading ? (
                    <ActivityIndicator color={colors.primary} size="small" />
                  ) : (
                    <Ionicons name="card-outline" size={24} color={colors.primary} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.connectTitle, { color: colors.text }]}>
                    {connectStatus.connected
                      ? (t('earnings.completeConnect') || 'Complete Stripe Setup')
                      : (t('earnings.setupConnect') || 'Set Up Stripe Payments')}
                  </Text>
                  <Text style={[styles.connectSubtitle, { color: colors.textSecondary }]}>
                    {t('earnings.connectDescription') || 'Connect your bank account to receive payouts'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            )}

            {connectStatus?.onboarding_complete && (
              <View style={[styles.connectDone, shadows.sm]}>
                <Ionicons name="checkmark-circle" size={20} color={colors.success} />
                <Text style={[styles.connectDoneText, { color: colors.success }]}>
                  {t('earnings.stripeConnected') || 'Stripe payments active'}
                </Text>
              </View>
            )}

            {/* Period Filter */}
            <View style={styles.chipRow}>
              {periods.map((p) => {
                const active = p.key === period;
                return (
                  <TouchableOpacity
                    key={p.key}
                    style={[styles.chip, { borderColor: colors.border, backgroundColor: colors.surface }, active && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                    onPress={() => setPeriod(p.key)}
                  >
                    <Text style={[styles.chipText, { color: colors.textSecondary }, active && styles.chipTextActive]}>{p.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Monthly Chart */}
            {monthlyData.length > 0 && (
              <View style={[styles.chartCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }, shadows.sm]}>
                <Text style={[styles.chartTitle, { color: colors.text }]}>{t('earnings.monthlyOverview') || 'Monthly Overview'}</Text>
                <View style={styles.chartContainer}>
                  {monthlyData.map((item) => (
                    <View key={item.month} style={styles.barWrapper}>
                      <Text style={[styles.barAmount, { color: colors.textMuted }]}>
                        {item.amount > 0 ? `${Math.round(item.amount)}` : ''}
                      </Text>
                      <View style={[styles.barTrack, { backgroundColor: colors.borderLight }]}>
                        <View
                          style={[
                            styles.bar,
                            { height: `${Math.max((item.amount / maxMonthly) * 100, 4)}%`, backgroundColor: colors.primary },
                          ]}
                        />
                      </View>
                      <Text style={[styles.barLabel, { color: colors.textMuted }]}>{getMonthLabel(item.month)}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Transactions Header */}
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('earnings.recentTransactions') || 'Recent Transactions'}</Text>
          </>
        }
        ListEmptyComponent={
          <EmptyState
            emoji="💰"
            title={t('earnings.empty') || 'No earnings yet'}
            subtitle={t('earnings.emptySubtitle') || 'Completed bookings will appear here'}
          />
        }
        renderItem={({ item }) => (
          <View style={[styles.transactionCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }, shadows.sm]}>
            <View style={styles.transactionIcon}>
              <Ionicons name="checkmark-circle" size={24} color={colors.success} />
            </View>
            <View style={styles.transactionInfo}>
              <Text style={[styles.transactionTitle, { color: colors.text }]} numberOfLines={1}>
                {item.service_description || t('earnings.service') || 'Service'}
              </Text>
              <Text style={[styles.transactionMeta, { color: colors.textMuted }]}>
                {(item.users as any)?.full_name || t('earnings.client') || 'Client'} · {formatDate(item.booking_date)}
              </Text>
            </View>
            <Text style={[styles.transactionAmount, { color: colors.success }]}>
              +{formatCurrency(item.total_price || 0)}
            </Text>
          </View>
        )}
        ListFooterComponent={<View style={{ height: 32 }} />}
      />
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
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  list: { paddingHorizontal: 16, flexGrow: 1 },
  totalCard: {
    backgroundColor: '#4F46E5',
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginTop: 16,
    marginBottom: 16,
    alignItems: 'center',
  },
  totalLabel: { fontSize: 14, fontWeight: '500', color: 'rgba(255,255,255,0.8)' },
  totalAmount: { fontSize: 36, fontWeight: '800', color: '#ffffff', marginTop: 4 },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
  },
  pendingText: { fontSize: 13, color: '#ffffff', marginLeft: 6, fontWeight: '500' },
  chipRow: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    marginRight: 8,
  },
  chipActive: { backgroundColor: '#4F46E5', borderColor: '#4F46E5' },
  chipText: { fontSize: 13, fontWeight: '500' },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  chartCard: {
    borderRadius: borderRadius.xl,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
  },
  chartTitle: { fontSize: 16, fontWeight: '700', marginBottom: 16 },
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
    height: 80,
    borderRadius: borderRadius.sm,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  bar: {
    width: '100%',
    borderRadius: borderRadius.sm,
  },
  barLabel: { fontSize: 11, marginTop: 4, fontWeight: '500' },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
  },
  transactionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
  },
  transactionIcon: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(34,197,94,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  transactionInfo: { flex: 1, marginLeft: 12 },
  transactionTitle: { fontSize: 15, fontWeight: '600' },
  transactionMeta: { fontSize: 13, marginTop: 2 },
  transactionAmount: { fontSize: 16, fontWeight: '700' },
  connectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(99,102,241,0.1)',
    borderRadius: borderRadius.xl,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(99,102,241,0.3)',
  },
  connectIcon: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  connectTitle: { fontSize: 15, fontWeight: '700' },
  connectSubtitle: { fontSize: 13, marginTop: 2 },
  connectDone: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(34,197,94,0.15)',
    borderRadius: borderRadius.lg,
    padding: 12,
    marginBottom: 16,
    gap: 6,
  },
  connectDoneText: { fontSize: 14, fontWeight: '600' },
});
