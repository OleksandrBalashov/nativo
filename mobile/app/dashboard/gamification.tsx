import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity,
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

const LEVEL_THRESHOLDS: Record<string, number> = {
  newcomer: 0,
  rising: 200,
  master: 600,
  expert: 1500,
  legend: 3500,
};

const LEVELS = ['newcomer', 'rising', 'master', 'expert', 'legend'];

const LEVEL_COLORS: Record<string, { bg: string; text: string; icon: string }> = {
  newcomer: { bg: '#f3f4f6', text: '#6b7280', icon: 'star-outline' },
  rising: { bg: '#dbeafe', text: '#2563eb', icon: 'trending-up' },
  master: { bg: '#ede9fe', text: '#7c3aed', icon: 'ribbon' },
  expert: { bg: '#fef3c7', text: '#d97706', icon: 'trophy' },
  legend: { bg: '#fef9c3', text: '#ca8a04', icon: 'diamond' },
};

export default function GamificationScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [gamification, setGamification] = useState<any>(null);
  const [achievements, setAchievements] = useState<{ earned: any[]; all: any[] }>({ earned: [], all: [] });
  const [levelInfo, setLevelInfo] = useState<any>(null);

  const fetchData = useCallback(async () => {
    if (!user) return;

    // Get provider id
    const { data: provider } = await supabase
      .from('providers')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (!provider) {
      setLoading(false);
      return;
    }

    // Fetch gamification data
    const { data: gData } = await (supabase as any)
      .from('provider_gamification')
      .select('*')
      .eq('provider_id', provider.id)
      .single();

    const g = gData || {
      level: 'newcomer', xp: 0,
      response_streak: 0, best_response_streak: 0,
      orders_completed: 0, orders_this_month: 0,
      five_star_reviews: 0, repeat_clients: 0,
      monthly_quest_target: 5, monthly_quest_progress: 0,
    };

    setGamification(g);

    // Calculate level info
    const currentIdx = LEVELS.indexOf(g.level);
    const nextLevel = currentIdx < LEVELS.length - 1 ? LEVELS[currentIdx + 1] : null;
    const nextThreshold = nextLevel ? LEVEL_THRESHOLDS[nextLevel] : null;

    setLevelInfo({
      current: g.level,
      nextLevel,
      xpForNext: nextThreshold ? nextThreshold - g.xp : 0,
      nextThreshold,
    });

    // Fetch achievements
    const { data: earned } = await (supabase as any)
      .from('provider_achievements')
      .select('achievement_id, earned_at, achievements(slug, icon, category, xp_reward)')
      .eq('provider_id', provider.id);

    const { data: allAch } = await (supabase as any)
      .from('achievements')
      .select('*')
      .order('sort_order');

    setAchievements({
      earned: earned || [],
      all: allAch || [],
    });

    setLoading(false);
  }, [user]);

  useEffect(() => { fetchData(); }, [fetchData]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }

  if (loading) return <LoadingScreen />;
  if (!gamification) return null;

  const g = gamification;
  const lc = LEVEL_COLORS[g.level] || LEVEL_COLORS.newcomer;
  const xpProgress = levelInfo?.nextThreshold
    ? Math.min(100, Math.round((g.xp / levelInfo.nextThreshold) * 100))
    : 100;
  const questProgress = g.monthly_quest_target
    ? Math.min(100, Math.round((g.monthly_quest_progress / g.monthly_quest_target) * 100))
    : 0;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t('gamification.title') || 'Achievements'}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Level Card */}
        <View style={[styles.levelCard, { backgroundColor: lc.bg }]}>
          <View style={styles.levelHeader}>
            <View style={[styles.levelBadge, { backgroundColor: lc.text + '20' }]}>
              <Ionicons name={lc.icon as any} size={28} color={lc.text} />
            </View>
            <View style={styles.levelTextGroup}>
              <Text style={[styles.levelLabel, { color: lc.text }]}>
                {t(`gamification.levels.${g.level}`) || g.level}
              </Text>
              <Text style={[styles.xpText, { color: colors.textSecondary }]}>{g.xp} XP</Text>
            </View>
          </View>

          {/* XP Progress */}
          {levelInfo?.nextLevel && (
            <View style={styles.progressSection}>
              <View style={styles.progressBarBg}>
                <View style={[styles.progressBarFill, { width: `${xpProgress}%`, backgroundColor: lc.text }]} />
              </View>
              <Text style={[styles.progressLabel, { color: colors.textSecondary }]}>
                {levelInfo.xpForNext} XP → {t(`gamification.levels.${levelInfo.nextLevel}`) || levelInfo.nextLevel}
              </Text>
            </View>
          )}
        </View>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }, shadows.sm]}>
            <Ionicons name="flame" size={24} color={g.response_streak >= 7 ? '#f97316' : colors.textMuted} />
            <Text style={[styles.statValue, { color: colors.text }]}>{g.response_streak}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>{t('gamification.streak') || 'Day Streak'}</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }, shadows.sm]}>
            <Ionicons name="checkmark-done" size={24} color={colors.success} />
            <Text style={[styles.statValue, { color: colors.text }]}>{g.orders_completed}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>{t('gamification.ordersCompleted') || 'Orders'}</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }, shadows.sm]}>
            <Ionicons name="star" size={24} color="#eab308" />
            <Text style={[styles.statValue, { color: colors.text }]}>{g.five_star_reviews}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>{t('gamification.fiveStarReviews') || '5★ Reviews'}</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }, shadows.sm]}>
            <Ionicons name="people" size={24} color={colors.primary} />
            <Text style={[styles.statValue, { color: colors.text }]}>{g.repeat_clients}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>{t('gamification.repeatClients') || 'Repeat'}</Text>
          </View>
        </View>

        {/* Monthly Quest */}
        <View style={[styles.questCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }, shadows.sm]}>
          <View style={styles.questHeader}>
            <Ionicons name="flag" size={20} color={colors.primary} />
            <Text style={[styles.questTitle, { color: colors.text }]}>{t('gamification.monthlyQuest') || 'Monthly Quest'}</Text>
          </View>
          <Text style={[styles.questDesc, { color: colors.textSecondary }]}>
            {(t('gamification.questTarget') || 'Complete {target} orders this month').replace('{target}', String(g.monthly_quest_target))}
          </Text>
          <View style={styles.questProgress}>
            <View style={[styles.questBarBg, { backgroundColor: colors.borderLight }]}>
              <View style={[styles.questBarFill, { width: `${questProgress}%`, backgroundColor: colors.success }]} />
            </View>
            <Text style={[styles.questCount, { color: colors.text }]}>{g.monthly_quest_progress}/{g.monthly_quest_target}</Text>
          </View>
          {questProgress >= 100 && (
            <Text style={[styles.questDone, { color: colors.success }]}>🎉 {t('gamification.questComplete') || 'Quest complete!'}</Text>
          )}
        </View>

        {/* Achievements */}
        {achievements.all.length > 0 && (
          <View style={[styles.achievementsCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }, shadows.sm]}>
            <View style={styles.achievementsHeader}>
              <Ionicons name="medal" size={20} color="#d97706" />
              <Text style={[styles.achievementsTitle, { color: colors.text }]}>
                {t('gamification.achievements') || 'Achievements'}
              </Text>
              <Text style={[styles.achievementsCount, { color: colors.textMuted }]}>
                {achievements.earned.length}/{achievements.all.length}
              </Text>
            </View>
            <View style={styles.achievementsGrid}>
              {achievements.all.map((a: any) => {
                const isEarned = achievements.earned.some((e: any) => e.achievement_id === a.id);
                return (
                  <View
                    key={a.id}
                    style={[
                      styles.achievementItem,
                      isEarned ? styles.achievementEarned : styles.achievementLocked,
                    ]}
                  >
                    <Text style={styles.achievementIcon}>{a.icon}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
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

  levelCard: {
    margin: 16, padding: spacing.xl, borderRadius: borderRadius.xl,
  },
  levelHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  levelBadge: {
    width: 56, height: 56, borderRadius: borderRadius.xl,
    alignItems: 'center', justifyContent: 'center',
  },
  levelTextGroup: { marginLeft: 16 },
  levelLabel: { fontSize: 22, fontWeight: '800' },
  xpText: { fontSize: 14, marginTop: 2, fontWeight: '600' },
  progressSection: { marginTop: 4 },
  progressBarBg: {
    height: 8, backgroundColor: 'rgba(0,0,0,0.1)', borderRadius: borderRadius.full,
    overflow: 'hidden',
  },
  progressBarFill: { height: 8, borderRadius: borderRadius.full },
  progressLabel: { fontSize: 12, marginTop: 6, textAlign: 'right' },

  statsGrid: {
    flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, gap: 10,
    marginBottom: 16,
  },
  statCard: {
    width: '47%', borderRadius: borderRadius.xl,
    padding: 14, alignItems: 'center', borderWidth: 1,
    flexGrow: 1,
  },
  statValue: { fontSize: 24, fontWeight: '800', marginTop: 6 },
  statLabel: { fontSize: 12, marginTop: 2, fontWeight: '500' },

  questCard: {
    marginHorizontal: 16, borderRadius: borderRadius.xl,
    padding: 16, marginBottom: 16, borderWidth: 1,
  },
  questHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  questTitle: { fontSize: 16, fontWeight: '700', marginLeft: 8 },
  questDesc: { fontSize: 13, marginBottom: 12 },
  questProgress: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  questBarBg: {
    flex: 1, height: 10,
    borderRadius: borderRadius.full, overflow: 'hidden',
  },
  questBarFill: { height: 10, borderRadius: borderRadius.full },
  questCount: { fontSize: 14, fontWeight: '600' },
  questDone: { fontSize: 13, fontWeight: '600', marginTop: 8 },

  achievementsCard: {
    marginHorizontal: 16, borderRadius: borderRadius.xl,
    padding: 16, borderWidth: 1,
  },
  achievementsHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  achievementsTitle: { fontSize: 16, fontWeight: '700', marginLeft: 8, flex: 1 },
  achievementsCount: { fontSize: 13 },
  achievementsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  achievementItem: {
    width: 48, height: 48, borderRadius: borderRadius.lg,
    alignItems: 'center', justifyContent: 'center',
  },
  achievementEarned: { backgroundColor: '#fef3c7', borderWidth: 1, borderColor: '#fde68a' },
  achievementLocked: { backgroundColor: '#f3f4f6', borderWidth: 1, borderColor: '#e5e7eb', opacity: 0.35 },
  achievementIcon: { fontSize: 22 },
});
