import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { borderRadius, shadows, spacing } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { LoadingScreen } from '@/components/layout/LoadingScreen';

interface Stats {
  users: number;
  providers: number;
  pendingVerifications: number;
  totalRequests: number;
  activeRequests: number;
  pendingReports: number;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const STAT_CARD_WIDTH = (SCREEN_WIDTH - 32 - 10) / 2; // paddingHorizontal 16 + gap 10

export default function AdminDashboard() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { t } = useTranslation();
  const [stats, setStats] = useState<Stats>({
    users: 0, providers: 0, pendingVerifications: 0,
    totalRequests: 0, activeRequests: 0, pendingReports: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const SECTION_GROUPS = {
    moderation: [
      { key: 'verifications', icon: 'shield-checkmark-outline' as const, route: '/admin/verifications', color: colors.warning },
      { key: 'reports', icon: 'flag-outline' as const, route: '/admin/reports', color: colors.error },
      { key: 'users', icon: 'people-outline' as const, route: '/admin/users', color: colors.primary },
    ],
    content: [
      { key: 'categories', icon: 'grid-outline' as const, route: '/admin/categories', color: colors.accent },
      { key: 'pages', icon: 'document-text-outline' as const, route: '/admin/pages', color: colors.primaryDark },
      { key: 'emails', icon: 'mail-outline' as const, route: '/admin/emails', color: colors.info },
    ],
    insights: [
      { key: 'analytics', icon: 'bar-chart-outline' as const, route: '/admin/analytics', color: colors.info },
      { key: 'finance', icon: 'wallet-outline' as const, route: '/admin/finance', color: colors.success },
      { key: 'settings', icon: 'settings-outline' as const, route: '/admin/settings', color: colors.textSecondary },
    ],
  };

  const SECTION_DESCRIPTIONS: Record<string, string> = {
    verifications: 'Review provider documents and OCR results',
    reports: 'Handle user reports and content moderation',
    users: 'Manage users, roles and permissions',
    categories: 'Add and organize service categories',
    pages: 'Edit CMS pages and legal content',
    emails: 'Manage email templates and bulk sends',
    analytics: 'View platform metrics and growth data',
    finance: 'Track revenue, bookings and payouts',
    settings: 'Platform configuration and integrations',
  };

  const fetchStats = useCallback(async () => {
    const [usersRes, providersRes, pendingRes, requestsRes, activeRes, reportsRes] = await Promise.all([
      supabase.from('users').select('id', { count: 'exact', head: true }),
      supabase.from('providers').select('id', { count: 'exact', head: true }),
      supabase.from('providers').select('id', { count: 'exact', head: true }).eq('verification_status', 'pending'),
      supabase.from('requests').select('id', { count: 'exact', head: true }),
      supabase.from('requests').select('id', { count: 'exact', head: true }).eq('status', 'open'),
      supabase.from('reports' as any).select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    ]);

    setStats({
      users: usersRes.count || 0,
      providers: providersRes.count || 0,
      pendingVerifications: pendingRes.count || 0,
      totalRequests: requestsRes.count || 0,
      activeRequests: activeRes.count || 0,
      pendingReports: reportsRes.count || 0,
    });
    setLoading(false);
  }, []);

  useEffect(() => { fetchStats(); }, [fetchStats]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchStats();
    setRefreshing(false);
  }

  if (!user?.is_admin) {
    router.back();
    return null;
  }

  if (loading) return <LoadingScreen />;

  const statCards: {
    key: keyof Stats;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    bgColor: string;
    route?: string;
  }[] = [
    { key: 'users', icon: 'people', color: colors.primary, bgColor: colors.infoBg, route: '/admin/users' },
    { key: 'providers', icon: 'briefcase', color: colors.accent, bgColor: colors.successBg },
    { key: 'pendingVerifications', icon: 'hourglass', color: colors.warning, bgColor: colors.warningBg, route: '/admin/verifications' },
    { key: 'totalRequests', icon: 'document-text', color: colors.info, bgColor: colors.infoBg },
    { key: 'activeRequests', icon: 'flash', color: colors.success, bgColor: colors.successBg },
    { key: 'pendingReports', icon: 'flag', color: colors.error, bgColor: colors.errorBg, route: '/admin/reports' },
  ];

  const sectionGroupEntries = [
    { title: t('admin.groups.moderation') || 'Moderation', sections: SECTION_GROUPS.moderation },
    { title: t('admin.groups.content') || 'Content Management', sections: SECTION_GROUPS.content },
    { title: t('admin.groups.insights') || 'Insights & Settings', sections: SECTION_GROUPS.insights },
  ];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>{t('admin.title') || 'Admin Panel'}</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>Nativo</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          {statCards.map((sc) => {
            const isWarning = (sc.key === 'pendingVerifications' || sc.key === 'pendingReports') && stats[sc.key] > 0;
            const CardComponent = sc.route ? TouchableOpacity : View;
            return (
              <CardComponent
                key={sc.key}
                style={[
                  styles.statCard,
                  shadows.sm,
                  { backgroundColor: colors.surface, borderColor: colors.borderLight },
                  isWarning && { borderColor: colors.warning, borderWidth: 1.5 },
                ]}
                {...(sc.route ? { onPress: () => router.push(sc.route as any), activeOpacity: 0.7 } : {})}
              >
                <View style={[styles.statIcon, { backgroundColor: isWarning ? colors.warningBg : sc.bgColor }]}>
                  <Ionicons name={sc.icon} size={18} color={isWarning ? colors.warning : sc.color} />
                </View>
                <Text style={[styles.statCount, { color: colors.text }, isWarning && { color: colors.warning }]}>
                  {stats[sc.key]}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                  {t(`admin.stats.${sc.key}`) || sc.key}
                </Text>
                {sc.route && (
                  <View style={styles.statTapHint}>
                    <Ionicons name="open-outline" size={10} color={colors.textMuted} />
                  </View>
                )}
              </CardComponent>
            );
          })}
        </View>

        {/* Section Groups */}
        {sectionGroupEntries.map((group) => (
          <View key={group.title} style={styles.sectionGroupWrapper}>
            <Text style={[styles.groupTitle, { color: colors.textMuted }]}>{group.title}</Text>
            <View style={styles.sectionGroup}>
              {group.sections.map((sec) => {
                const desc = t(`admin.sections.${sec.key}Desc`) || SECTION_DESCRIPTIONS[sec.key] || '';
                const badge = sec.key === 'verifications' && stats.pendingVerifications > 0
                  ? stats.pendingVerifications
                  : sec.key === 'reports' && stats.pendingReports > 0
                    ? stats.pendingReports
                    : null;

                return (
                  <TouchableOpacity
                    key={sec.key}
                    style={[styles.sectionCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
                    onPress={() => router.push(sec.route as any)}
                    activeOpacity={0.65}
                  >
                    <View style={[styles.sectionIcon, { backgroundColor: sec.color + '15' }]}>
                      <Ionicons name={sec.icon} size={22} color={sec.color} />
                    </View>
                    <View style={styles.sectionInfo}>
                      <View style={styles.sectionTitleRow}>
                        <Text style={[styles.sectionTitle, { color: colors.text }]}>
                          {t(`admin.sections.${sec.key}`) || sec.key}
                        </Text>
                        {badge !== null && (
                          <View style={[styles.sectionBadge, { backgroundColor: colors.error }]}>
                            <Text style={styles.sectionBadgeText}>{badge}</Text>
                          </View>
                        )}
                      </View>
                      {desc.length > 0 && (
                        <Text style={[styles.sectionDesc, { color: colors.textMuted }]} numberOfLines={2}>
                          {desc}
                        </Text>
                      )}
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ))}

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
  headerCenter: {
    alignItems: 'center',
  },
  headerSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: 1,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  content: { paddingHorizontal: 16, paddingTop: 16 },

  // Stats
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 24,
  },
  statCard: {
    flexGrow: 1,
    flexBasis: STAT_CARD_WIDTH - 10,
    minWidth: STAT_CARD_WIDTH - 10,
    borderRadius: borderRadius.xl,
    padding: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  statCount: { fontSize: 22, fontWeight: '800' },
  statLabel: { fontSize: 11, marginTop: 2, textAlign: 'center' },
  statTapHint: {
    position: 'absolute',
    top: 8,
    right: 8,
    opacity: 0.5,
  },

  // Section groups
  sectionGroupWrapper: {
    marginBottom: 20,
  },
  groupTitle: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 10,
    paddingLeft: 2,
  },
  sectionGroup: { gap: 8 },
  sectionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.xl,
    padding: 14,
    borderWidth: 1,
  },
  sectionIcon: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionInfo: { flex: 1, marginLeft: 14 },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: { fontSize: 15, fontWeight: '600' },
  sectionDesc: { fontSize: 13, marginTop: 2, lineHeight: 18 },
  sectionBadge: {
    borderRadius: borderRadius.full,
    paddingHorizontal: 7,
    paddingVertical: 1,
    minWidth: 20,
    alignItems: 'center',
  },
  sectionBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
});
