import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, RefreshControl, TouchableOpacity,
  Share, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { borderRadius, spacing, shadows } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { EmptyState } from '@/components/layout/EmptyState';
import { LoadingScreen } from '@/components/layout/LoadingScreen';

interface ReferralUser {
  id: string;
  created_at: string;
}

export default function ReferralsScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { t, language } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [referralCode, setReferralCode] = useState('');
  const [totalReferrals, setTotalReferrals] = useState(0);
  const [successfulReferrals, setSuccessfulReferrals] = useState(0);
  const [bonusEarned, setBonusEarned] = useState(0);
  const [referredUsers, setReferredUsers] = useState<ReferralUser[]>([]);
  const [copied, setCopied] = useState(false);

  const generateReferralCode = useCallback((userId: string): string => {
    // Generate a deterministic referral code from user ID
    const prefix = 'NAT';
    const suffix = userId.replace(/-/g, '').substring(0, 6).toUpperCase();
    return `${prefix}-${suffix}`;
  }, []);

  const fetchReferrals = useCallback(async () => {
    if (!user) return;

    const code = generateReferralCode(user.id);
    setReferralCode(code);

    // Query users who were referred by this user
    // In production, this would use a referrals table
    // For now, we simulate by checking users with referral_code matching
    const { data: referred, count } = await supabase
      .from('users')
      .select('id, created_at', { count: 'exact' })
      .eq('referred_by' as any, user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (referred) {
      setReferredUsers(referred);
      setTotalReferrals(count || referred.length);

      // Count successful referrals (users who became providers)
      const { count: providerCount } = await supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .eq('referred_by' as any, user.id)
        .eq('is_provider', true);

      setSuccessfulReferrals(providerCount || 0);

      // Bonus: 5 EUR per successful referral
      setBonusEarned((providerCount || 0) * 5);
    } else {
      setReferredUsers([]);
      setTotalReferrals(0);
      setSuccessfulReferrals(0);
      setBonusEarned(0);
    }

    setLoading(false);
  }, [user, generateReferralCode]);

  useEffect(() => { fetchReferrals(); }, [fetchReferrals]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchReferrals();
    setRefreshing(false);
  }

  async function handleCopyCode() {
    await Clipboard.setStringAsync(referralCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleShare() {
    const referralLink = `https://nativo.de/register?ref=${referralCode}`;
    try {
      await Share.share({
        message: `${t('referrals.shareMessage') || 'Join Nativo and find trusted service providers!'}\n\n${referralLink}`,
        url: referralLink,
      });
    } catch (err: any) {
      if (err.message !== 'User did not share') {
        Alert.alert(t('common.error') || 'Error', err.message);
      }
    }
  }

  function formatDate(dateStr: string): string {
    const locale = ({ uk: 'uk-UA', de: 'de-DE', ru: 'ru-RU', en: 'en-US' } as Record<string, string>)[language] || 'en-US';
    const d = new Date(dateStr);
    return d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  if (loading) return <LoadingScreen />;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t('referrals.title') || 'Referrals'}</Text>
        <View style={{ width: 40 }} />
      </View>

      <FlatList
        data={referredUsers}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        ListHeaderComponent={
          <>
            {/* Referral Code Card */}
            <View style={[styles.codeCard, shadows.md]}>
              <Text style={styles.codeLabel}>{t('referrals.yourCode') || 'Your Referral Code'}</Text>
              <View style={styles.codeRow}>
                <Text style={styles.codeText}>{referralCode}</Text>
                <TouchableOpacity onPress={handleCopyCode} style={styles.copyBtn} activeOpacity={0.7}>
                  <Ionicons
                    name={copied ? 'checkmark-circle' : 'copy-outline'}
                    size={20}
                    color={copied ? colors.success : '#ffffff'}
                  />
                  <Text style={styles.copyBtnText}>
                    {copied ? (t('referrals.copied') || 'Copied!') : (t('referrals.copy') || 'Copy')}
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity style={styles.shareBtn} onPress={handleShare} activeOpacity={0.7}>
                <Ionicons name="share-social-outline" size={20} color={colors.primary} />
                <Text style={[styles.shareBtnText, { color: colors.primary }]}>
                  {t('referrals.shareLink') || 'Share Referral Link'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Stats Row */}
            <View style={styles.statsRow}>
              <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }, shadows.sm]}>
                <Ionicons name="people-outline" size={24} color={colors.primary} />
                <Text style={[styles.statValue, { color: colors.text }]}>{totalReferrals}</Text>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>{t('referrals.totalReferrals') || 'Total'}</Text>
              </View>
              <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }, shadows.sm]}>
                <Ionicons name="checkmark-done-outline" size={24} color={colors.success} />
                <Text style={[styles.statValue, { color: colors.text }]}>{successfulReferrals}</Text>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>{t('referrals.successful') || 'Successful'}</Text>
              </View>
              <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }, shadows.sm]}>
                <Ionicons name="wallet-outline" size={24} color={colors.warning} />
                <Text style={[styles.statValue, { color: colors.text }]}>{bonusEarned} \u20AC</Text>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>{t('referrals.bonus') || 'Bonus'}</Text>
              </View>
            </View>

            {/* How it works */}
            <View style={[styles.howItWorks, { backgroundColor: colors.surface, borderColor: colors.borderLight }, shadows.sm]}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('referrals.howItWorks') || 'How It Works'}</Text>
              {[
                { step: '1', icon: 'share-outline' as const, text: t('referrals.step1') || 'Share your referral code with friends' },
                { step: '2', icon: 'person-add-outline' as const, text: t('referrals.step2') || 'They sign up using your code' },
                { step: '3', icon: 'gift-outline' as const, text: t('referrals.step3') || 'You both earn a bonus when they become a provider' },
              ].map((item) => (
                <View key={item.step} style={styles.stepRow}>
                  <View style={styles.stepIcon}>
                    <Ionicons name={item.icon} size={18} color={colors.primary} />
                  </View>
                  <Text style={[styles.stepText, { color: colors.text }]}>{item.text}</Text>
                </View>
              ))}
            </View>

            {/* Referred Users Header */}
            {referredUsers.length > 0 && (
              <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('referrals.referredUsers') || 'Referred Users'}</Text>
            )}
          </>
        }
        ListEmptyComponent={
          <EmptyState
            emoji="\uD83D\uDC65"
            title={t('referrals.empty') || 'No referrals yet'}
            subtitle={t('referrals.emptySubtitle') || 'Share your code to start earning bonuses'}
          />
        }
        renderItem={({ item }) => (
          <View style={[styles.userCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }, shadows.sm]}>
            <View style={[styles.userAvatar, { backgroundColor: colors.borderLight }]}>
              <Ionicons name="person" size={20} color={colors.textMuted} />
            </View>
            <View style={styles.userInfo}>
              <Text style={[styles.userName, { color: colors.text }]}>
                {t('referrals.userJoined') || 'User joined on'} {formatDate(item.created_at)}
              </Text>
              <Text style={[styles.userMeta, { color: colors.textMuted }]}>
                {t('referrals.referredBy') || 'Referred via'} {referralCode}
              </Text>
            </View>
            <Ionicons name="checkmark-circle" size={20} color={colors.success} />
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
  codeCard: {
    backgroundColor: '#4F46E5',
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginTop: 16,
    marginBottom: 16,
    alignItems: 'center',
  },
  codeLabel: { fontSize: 14, fontWeight: '500', color: 'rgba(255,255,255,0.8)', marginBottom: 8 },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  codeText: {
    fontSize: 28,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 2,
    marginRight: 12,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: borderRadius.full,
  },
  copyBtnText: { fontSize: 13, color: '#ffffff', fontWeight: '600', marginLeft: 4 },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: borderRadius.lg,
    width: '100%',
  },
  shareBtnText: { fontSize: 15, fontWeight: '700', marginLeft: 8 },
  statsRow: {
    flexDirection: 'row',
    marginBottom: 20,
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: borderRadius.xl,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
  },
  statValue: { fontSize: 20, fontWeight: '800', marginTop: 6 },
  statLabel: { fontSize: 12, marginTop: 2, fontWeight: '500' },
  howItWorks: {
    borderRadius: borderRadius.xl,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  stepIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(99,102,241,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  stepText: { flex: 1, fontSize: 14, fontWeight: '500', lineHeight: 20 },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
  },
  userAvatar: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userInfo: { flex: 1, marginLeft: 12 },
  userName: { fontSize: 14, fontWeight: '600' },
  userMeta: { fontSize: 12, marginTop: 2 },
});
