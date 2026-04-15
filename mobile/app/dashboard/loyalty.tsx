import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, RefreshControl, TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { borderRadius, spacing, shadows } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import { EmptyState } from '@/components/layout/EmptyState';

const TIER_THRESHOLDS: Record<string, number> = {
  bronze: 0,
  silver: 500,
  gold: 2000,
  platinum: 5000,
};

const TIERS = ['bronze', 'silver', 'gold', 'platinum'];

const TIER_STYLES: Record<string, { bg: string; text: string; icon: string }> = {
  bronze: { bg: '#fef3c7', text: '#92400e', icon: 'shield-outline' },
  silver: { bg: '#e5e7eb', text: '#4b5563', icon: 'shield-half' },
  gold: { bg: '#fef9c3', text: '#a16207', icon: 'shield-checkmark' },
  platinum: { bg: '#ede9fe', text: '#6d28d9', icon: 'diamond' },
};

const TIER_DISCOUNTS: Record<string, number> = {
  bronze: 0,
  silver: 3,
  gold: 5,
  platinum: 10,
};

const TX_ICONS: Record<string, { icon: string; color: string }> = {
  welcome_earn: { icon: 'gift', color: '#22c55e' },
  booking_earn: { icon: 'checkmark-circle', color: '#3b82f6' },
  review_earn: { icon: 'star', color: '#eab308' },
  referral_earn: { icon: 'people', color: '#8b5cf6' },
  redemption: { icon: 'cart', color: '#ef4444' },
};

export default function LoyaltyScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { t, language } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loyalty, setLoyalty] = useState<any>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [tierInfo, setTierInfo] = useState<any>(null);

  const fetchData = useCallback(async () => {
    if (!user) return;

    // Fetch loyalty data
    const { data: lData } = await (supabase as any)
      .from('loyalty_points')
      .select('*')
      .eq('user_id', user.id)
      .single();

    const l = lData || {
      points: 0,
      lifetime_points: 0,
      tier: 'bronze',
      tier_discount_pct: 0,
    };

    setLoyalty(l);

    // Calculate tier info
    const currentIdx = TIERS.indexOf(l.tier);
    const nextTier = currentIdx < TIERS.length - 1 ? TIERS[currentIdx + 1] : null;
    const nextThreshold = nextTier ? TIER_THRESHOLDS[nextTier] : null;

    setTierInfo({
      current: l.tier,
      nextTier,
      pointsToNext: nextThreshold ? Math.max(0, nextThreshold - l.lifetime_points) : 0,
      nextThreshold,
      discount: TIER_DISCOUNTS[l.tier] || 0,
    });

    // Fetch transactions
    const { data: txData } = await (supabase as any)
      .from('loyalty_transactions')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    setTransactions(txData || []);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchData(); }, [fetchData]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }

  function formatDate(dateStr: string): string {
    const locale = ({ uk: 'uk-UA', de: 'de-DE', ru: 'ru-RU', en: 'en-US' } as Record<string, string>)[language] || 'en-US';
    const d = new Date(dateStr);
    return d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  if (loading) return <LoadingScreen />;
  if (!loyalty) return null;

  const tc = TIER_STYLES[loyalty.tier] || TIER_STYLES.bronze;
  const tierProgress = tierInfo?.nextThreshold
    ? Math.min(100, Math.round((loyalty.lifetime_points / tierInfo.nextThreshold) * 100))
    : 100;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t('loyalty.title') || 'Loyalty Points'}</Text>
        <View style={{ width: 40 }} />
      </View>

      <FlatList
        data={transactions}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        ListHeaderComponent={
          <>
            {/* Tier Card */}
            <View style={[styles.tierCard, { backgroundColor: tc.bg }]}>
              <View style={styles.tierHeader}>
                <View style={[styles.tierBadge, { backgroundColor: tc.text + '20' }]}>
                  <Ionicons name={tc.icon as any} size={32} color={tc.text} />
                </View>
                <View style={styles.tierTextGroup}>
                  <Text style={[styles.tierName, { color: tc.text }]}>
                    {t(`loyalty.tiers.${loyalty.tier}`) || loyalty.tier}
                  </Text>
                  {tierInfo?.discount > 0 && (
                    <Text style={[styles.discountLabel, { color: colors.textSecondary }]}>
                      {tierInfo.discount}% {t('loyalty.discount') || 'discount'}
                    </Text>
                  )}
                </View>
              </View>

              {/* Points Display */}
              <View style={styles.pointsRow}>
                <View style={styles.pointsBlock}>
                  <Text style={[styles.pointsValue, { color: tc.text }]}>{loyalty.points}</Text>
                  <Text style={[styles.pointsLabel, { color: colors.textSecondary }]}>{t('loyalty.available') || 'Available'}</Text>
                </View>
                <View style={[styles.pointsDivider, { backgroundColor: tc.text + '20' }]} />
                <View style={styles.pointsBlock}>
                  <Text style={[styles.pointsValue, { color: tc.text }]}>{loyalty.lifetime_points}</Text>
                  <Text style={[styles.pointsLabel, { color: colors.textSecondary }]}>{t('loyalty.lifetime') || 'Lifetime'}</Text>
                </View>
              </View>

              {/* Tier Progress */}
              {tierInfo?.nextTier && (
                <View style={styles.tierProgress}>
                  <View style={styles.tierProgressBarBg}>
                    <View style={[styles.tierProgressBarFill, { width: `${tierProgress}%`, backgroundColor: tc.text }]} />
                  </View>
                  <Text style={[styles.tierProgressLabel, { color: colors.textSecondary }]}>
                    {tierInfo.pointsToNext} pts → {t(`loyalty.tiers.${tierInfo.nextTier}`) || tierInfo.nextTier}
                  </Text>
                </View>
              )}
            </View>

            {/* How Points Work */}
            <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }, shadows.sm]}>
              <Text style={[styles.infoTitle, { color: colors.text }]}>{t('loyalty.howItWorks') || 'How Points Work'}</Text>
              {[
                { icon: 'checkmark-circle' as const, text: t('loyalty.earnBooking') || 'Earn 100 pts per booking', color: '#3b82f6' },
                { icon: 'star' as const, text: t('loyalty.earnReview') || 'Earn 50 pts per review', color: '#eab308' },
                { icon: 'people' as const, text: t('loyalty.earnReferral') || 'Earn 200 pts per referral', color: '#8b5cf6' },
              ].map((item, i) => (
                <View key={i} style={styles.infoRow}>
                  <Ionicons name={item.icon} size={18} color={item.color} />
                  <Text style={[styles.infoRowText, { color: colors.text }]}>{item.text}</Text>
                </View>
              ))}
            </View>

            {/* Transactions Header */}
            {transactions.length > 0 && (
              <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('loyalty.history') || 'Points History'}</Text>
            )}
          </>
        }
        ListEmptyComponent={
          <EmptyState
            emoji="🏆"
            title={t('loyalty.noTransactions') || 'No transactions yet'}
            subtitle={t('loyalty.startEarning') || 'Book a service to start earning points'}
          />
        }
        renderItem={({ item }) => {
          const txStyle = TX_ICONS[item.type] || { icon: 'ellipse', color: colors.textMuted };
          const isPositive = item.points > 0;
          return (
            <View style={[styles.txCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }, shadows.sm]}>
              <View style={[styles.txIcon, { backgroundColor: txStyle.color + '15' }]}>
                <Ionicons name={txStyle.icon as any} size={20} color={txStyle.color} />
              </View>
              <View style={styles.txInfo}>
                <Text style={[styles.txDesc, { color: colors.text }]}>{item.description || item.type}</Text>
                <Text style={[styles.txDate, { color: colors.textMuted }]}>{formatDate(item.created_at)}</Text>
              </View>
              <Text style={[styles.txAmount, { color: isPositive ? colors.success : colors.error }]}>
                {isPositive ? '+' : ''}{item.points}
              </Text>
            </View>
          );
        }}
        ListFooterComponent={<View style={{ height: 32 }} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  list: { paddingHorizontal: 16, flexGrow: 1 },

  tierCard: { borderRadius: borderRadius.xl, padding: spacing.xl, marginTop: 16, marginBottom: 16 },
  tierHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  tierBadge: {
    width: 60, height: 60, borderRadius: borderRadius.xl,
    alignItems: 'center', justifyContent: 'center',
  },
  tierTextGroup: { marginLeft: 16 },
  tierName: { fontSize: 24, fontWeight: '800' },
  discountLabel: { fontSize: 14, marginTop: 2, fontWeight: '600' },

  pointsRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  pointsBlock: { flex: 1, alignItems: 'center' },
  pointsValue: { fontSize: 28, fontWeight: '800' },
  pointsLabel: { fontSize: 12, marginTop: 2, fontWeight: '500' },
  pointsDivider: { width: 1, height: 40 },

  tierProgress: { marginTop: 4 },
  tierProgressBarBg: {
    height: 8, backgroundColor: 'rgba(0,0,0,0.1)', borderRadius: borderRadius.full,
    overflow: 'hidden',
  },
  tierProgressBarFill: { height: 8, borderRadius: borderRadius.full },
  tierProgressLabel: { fontSize: 12, marginTop: 6, textAlign: 'right' },

  infoCard: {
    borderRadius: borderRadius.xl,
    padding: 16, marginBottom: 20, borderWidth: 1,
  },
  infoTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  infoRowText: { flex: 1, fontSize: 14, marginLeft: 10, fontWeight: '500' },

  sectionTitle: { fontSize: 18, fontWeight: '700', marginBottom: 12 },

  txCard: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: borderRadius.lg,
    padding: 14, marginBottom: 8, borderWidth: 1,
  },
  txIcon: {
    width: 40, height: 40, borderRadius: borderRadius.full,
    alignItems: 'center', justifyContent: 'center',
  },
  txInfo: { flex: 1, marginLeft: 12 },
  txDesc: { fontSize: 14, fontWeight: '600' },
  txDate: { fontSize: 12, marginTop: 2 },
  txAmount: { fontSize: 16, fontWeight: '800' },
});
