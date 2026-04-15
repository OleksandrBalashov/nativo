import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator,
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
import { LoadingScreen } from '@/components/layout/LoadingScreen';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nativo.de';

interface PlanFeature {
  label: string;
  free: boolean;
  premium: boolean;
}

export default function SubscriptionScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { t, language } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [currentPlan, setCurrentPlan] = useState<'free' | 'premium'>('free');
  const [expiresAt, setExpiresAt] = useState<string | null>(null);

  useEffect(() => {
    fetchSubscription();
  }, [user]);

  const [upgrading, setUpgrading] = useState(false);
  const [managingPortal, setManagingPortal] = useState(false);

  async function handleUpgrade(plan: 'pro' | 'business' = 'pro') {
    setUpgrading(true);
    try {
      const { data: { session: authSession } } = await supabase.auth.getSession();
      if (!authSession?.access_token) throw new Error('Not authenticated');

      const res = await fetch(`${API_URL}/api/stripe/create-checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authSession.access_token}`,
        },
        body: JSON.stringify({ plan }),
      });

      const data = await res.json();
      if (data.url) {
        await WebBrowser.openBrowserAsync(data.url);
        // Refresh subscription status after returning
        setLoading(true);
        setTimeout(() => {
          fetchSubscription();
        }, 1000);
      } else {
        throw new Error(data.error || 'Failed to create checkout');
      }
    } catch (err: any) {
      Alert.alert(t('common.error') || 'Error', err.message || 'Failed to start checkout');
    }
    setUpgrading(false);
  }

  async function handleManageSubscription() {
    setManagingPortal(true);
    try {
      const { data: { session: authSession } } = await supabase.auth.getSession();
      if (!authSession?.access_token) throw new Error('Not authenticated');

      const res = await fetch(`${API_URL}/api/stripe/create-portal`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authSession.access_token}`,
        },
      });

      const data = await res.json();
      if (data.url) {
        await WebBrowser.openBrowserAsync(data.url);
        setLoading(true);
        setTimeout(() => {
          fetchSubscription();
        }, 1000);
      } else {
        throw new Error(data.error || 'No subscription found');
      }
    } catch (err: any) {
      Alert.alert(t('common.error') || 'Error', err.message || 'Failed to open billing portal');
    }
    setManagingPortal(false);
  }

  async function fetchSubscription() {
    if (!user) return;
    const { data: prov } = await supabase
      .from('providers')
      .select('id, is_verified')
      .eq('user_id', user.id)
      .single();
    if (prov?.is_verified) {
      setCurrentPlan('premium');
    }
    setLoading(false);
  }

  function formatDate(dateStr: string): string {
    const locale = ({ uk: 'uk-UA', de: 'de-DE', ru: 'ru-RU', en: 'en-US' } as Record<string, string>)[language] || 'en-US';
    const d = new Date(dateStr);
    return d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  const features: PlanFeature[] = [
    { label: t('subscription.feature.createProfile') || 'Create provider profile', free: true, premium: true },
    { label: t('subscription.feature.receiveRequests') || 'Receive service requests', free: true, premium: true },
    { label: t('subscription.feature.messaging') || 'In-app messaging', free: true, premium: true },
    { label: t('subscription.feature.basicListing') || 'Basic listing', free: true, premium: true },
    { label: t('subscription.feature.priorityListing') || 'Priority in search results', free: false, premium: true },
    { label: t('subscription.feature.verifiedBadge') || 'Verified badge', free: false, premium: true },
    { label: t('subscription.feature.analytics') || 'Detailed analytics', free: false, premium: true },
    { label: t('subscription.feature.unlimitedPhotos') || 'Unlimited portfolio photos', free: false, premium: true },
    { label: t('subscription.feature.promotions') || 'Promotional placement', free: false, premium: true },
    { label: t('subscription.feature.support') || 'Priority support', free: false, premium: true },
  ];

  if (loading) return <LoadingScreen />;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t('subscription.title') || 'Subscription'}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Current Plan Card */}
        <View style={[styles.planCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }, currentPlan === 'premium' ? styles.planCardPremium : null, shadows.md]}>
          <View style={styles.planBadge}>
            <Ionicons
              name={currentPlan === 'premium' ? 'diamond' : 'person'}
              size={20}
              color={currentPlan === 'premium' ? colors.warning : colors.textMuted}
            />
          </View>
          <Text style={[styles.planName, { color: colors.text }, currentPlan === 'premium' && styles.planNamePremium]}>
            {currentPlan === 'premium'
              ? (t('subscription.premium') || 'Premium')
              : (t('subscription.free') || 'Free Plan')}
          </Text>
          <Text style={[styles.planDescription, { color: colors.textSecondary }]}>
            {currentPlan === 'premium'
              ? (t('subscription.premiumDesc') || 'You have full access to all features')
              : (t('subscription.freeDesc') || 'Basic features for getting started')}
          </Text>
          {currentPlan === 'premium' && expiresAt && (
            <View style={styles.expiresRow}>
              <Ionicons name="calendar-outline" size={14} color="rgba(255,255,255,0.7)" />
              <Text style={styles.expiresText}>
                {t('subscription.expiresOn') || 'Expires on'}: {formatDate(expiresAt)}
              </Text>
            </View>
          )}
          {currentPlan === 'premium' && (
            <View style={styles.activeIndicator}>
              <Ionicons name="checkmark-circle" size={16} color={colors.success} />
              <Text style={[styles.activeText, { color: colors.success }]}>{t('subscription.active') || 'Active'}</Text>
            </View>
          )}
        </View>

        {/* Comparison Table */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('subscription.comparison') || 'Plan Comparison'}</Text>

        <View style={[styles.comparisonCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }, shadows.sm]}>
          {/* Table Header */}
          <View style={[styles.comparisonHeader, { backgroundColor: colors.borderLight }]}>
            <Text style={[styles.comparisonHeaderText, { flex: 1, color: colors.textSecondary }]}>
              {t('subscription.featureLabel') || 'Feature'}
            </Text>
            <Text style={[styles.comparisonHeaderText, styles.comparisonCol, { color: colors.textSecondary }]}>
              {t('subscription.free') || 'Free'}
            </Text>
            <Text style={[styles.comparisonHeaderText, styles.comparisonCol, { color: colors.primary }]}>
              {t('subscription.premium') || 'Premium'}
            </Text>
          </View>

          {features.map((feature, index) => (
            <View
              key={index}
              style={[
                styles.comparisonRow,
                { borderBottomColor: colors.borderLight },
                index === features.length - 1 && { borderBottomWidth: 0 },
              ]}
            >
              <Text style={[styles.featureLabel, { flex: 1, color: colors.text }]}>{feature.label}</Text>
              <View style={styles.comparisonCol}>
                <Ionicons
                  name={feature.free ? 'checkmark-circle' : 'close-circle'}
                  size={20}
                  color={feature.free ? colors.success : colors.border}
                />
              </View>
              <View style={styles.comparisonCol}>
                <Ionicons
                  name={feature.premium ? 'checkmark-circle' : 'close-circle'}
                  size={20}
                  color={feature.premium ? colors.success : colors.border}
                />
              </View>
            </View>
          ))}
        </View>

        {/* Premium Benefits */}
        {currentPlan === 'free' && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('subscription.whyPremium') || 'Why Go Premium?'}</Text>

            <View style={[styles.benefitsCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }, shadows.sm]}>
              {[
                { icon: 'trending-up-outline' as const, text: t('subscription.benefit1') || 'Get up to 5x more visibility in search results' },
                { icon: 'shield-checkmark-outline' as const, text: t('subscription.benefit2') || 'Build trust with a verified provider badge' },
                { icon: 'bar-chart-outline' as const, text: t('subscription.benefit3') || 'Track your performance with detailed analytics' },
                { icon: 'images-outline' as const, text: t('subscription.benefit4') || 'Showcase your work with unlimited portfolio photos' },
              ].map((benefit, index) => (
                <View key={index} style={styles.benefitRow}>
                  <View style={styles.benefitIcon}>
                    <Ionicons name={benefit.icon} size={20} color={colors.primary} />
                  </View>
                  <Text style={[styles.benefitText, { color: colors.text }]}>{benefit.text}</Text>
                </View>
              ))}
            </View>

            {/* Upgrade Button */}
            <TouchableOpacity
              style={[styles.upgradeBtn, shadows.md, upgrading && { opacity: 0.7 }]}
              onPress={() => handleUpgrade('pro')}
              activeOpacity={0.8}
              disabled={upgrading}
            >
              {upgrading ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Ionicons name="diamond" size={20} color="#ffffff" />
              )}
              <Text style={styles.upgradeBtnText}>
                {t('subscription.upgrade') || 'Upgrade to Premium'}
              </Text>
              <Ionicons name="open-outline" size={18} color="rgba(255,255,255,0.7)" />
            </TouchableOpacity>

            <Text style={[styles.webNote, { color: colors.textMuted }]}>
              {t('subscription.webNote') || 'Payment is processed securely via Stripe'}
            </Text>
          </>
        )}

        {currentPlan === 'premium' && (
          <TouchableOpacity
            style={[styles.manageBtn, { backgroundColor: colors.surface, borderColor: colors.border }, shadows.sm, managingPortal && { opacity: 0.7 }]}
            onPress={handleManageSubscription}
            activeOpacity={0.8}
            disabled={managingPortal}
          >
            {managingPortal ? (
              <ActivityIndicator color={colors.primary} size="small" />
            ) : (
              <Ionicons name="settings-outline" size={20} color={colors.primary} />
            )}
            <Text style={[styles.manageBtnText, { color: colors.primary }]}>
              {t('subscription.manage') || 'Manage Subscription'}
            </Text>
            <Ionicons name="open-outline" size={16} color={colors.textMuted} />
          </TouchableOpacity>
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
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  scroll: { padding: 16 },
  planCard: {
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1,
  },
  planCardPremium: {
    backgroundColor: '#4F46E5',
    borderColor: '#3730A3',
  },
  planBadge: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  planName: { fontSize: 24, fontWeight: '800' },
  planNamePremium: { color: '#ffffff' },
  planDescription: { fontSize: 14, textAlign: 'center', marginTop: 4 },
  expiresRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
  },
  expiresText: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginLeft: 6 },
  activeIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    backgroundColor: 'rgba(34,197,94,0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
  },
  activeText: { fontSize: 13, fontWeight: '600', marginLeft: 4 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
  },
  comparisonCard: {
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    marginBottom: 24,
    borderWidth: 1,
  },
  comparisonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  comparisonHeaderText: { fontSize: 13, fontWeight: '700' },
  comparisonCol: { width: 60, alignItems: 'center' },
  comparisonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  featureLabel: { fontSize: 14, fontWeight: '500' },
  benefitsCard: {
    borderRadius: borderRadius.xl,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  benefitIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(99,102,241,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  benefitText: { flex: 1, fontSize: 14, fontWeight: '500', lineHeight: 20 },
  upgradeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4F46E5',
    borderRadius: borderRadius.xl,
    paddingVertical: 16,
    paddingHorizontal: 24,
    marginBottom: 8,
  },
  upgradeBtnText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#ffffff',
    marginHorizontal: 10,
  },
  webNote: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
  },
  manageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.xl,
    paddingVertical: 16,
    paddingHorizontal: 24,
    marginTop: 16,
    borderWidth: 1,
  },
  manageBtnText: {
    fontSize: 16,
    fontWeight: '600',
    marginHorizontal: 10,
  },
});
