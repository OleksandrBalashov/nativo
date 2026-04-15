import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, Alert, Switch } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { borderRadius, shadows, spacing } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

interface PlatformSettings {
  siteName: string;
  siteDescription: string;
  contactEmail: string;
  minPasswordLength: string;
  maxProvidersPerUser: string;
  maxImagesPerProvider: string;
  reviewModerationEnabled: boolean;
  autoApproveReviews: boolean;
  maintenanceMode: boolean;
  registrationEnabled: boolean;
  telegramBotUsername: string;
  supportTelegramUrl: string;
}

const DEFAULT_SETTINGS: PlatformSettings = {
  siteName: 'Nativo',
  siteDescription: '',
  contactEmail: '',
  minPasswordLength: '8',
  maxProvidersPerUser: '1',
  maxImagesPerProvider: '10',
  reviewModerationEnabled: false,
  autoApproveReviews: true,
  maintenanceMode: false,
  registrationEnabled: true,
  telegramBotUsername: '',
  supportTelegramUrl: '',
};

interface PlatformStats {
  totalUsers: number;
  totalProviders: number;
  totalReviews: number;
  totalRequests: number;
}

export default function AdminSettingsScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_SETTINGS);
  const [stats, setStats] = useState<PlatformStats>({
    totalUsers: 0,
    totalProviders: 0,
    totalReviews: 0,
    totalRequests: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchData = useCallback(async () => {
    await Promise.all([loadSettings(), loadStats()]);
    setLoading(false);
  }, []);

  const loadSettings = async () => {
    const { data: rows } = await supabase.from('settings' as any).select('key, value');

    if (rows && rows.length > 0) {
      const loaded = { ...DEFAULT_SETTINGS };
      for (const row of rows as any[]) {
        if (row.key in loaded) {
          const currentVal = (loaded as any)[row.key];
          if (typeof currentVal === 'boolean') {
            (loaded as any)[row.key] = row.value === 'true' || row.value === true;
          } else {
            (loaded as any)[row.key] = row.value;
          }
        }
      }
      setSettings(loaded);
    }
  };

  const loadStats = async () => {
    const [usersCount, providersCount, reviewsCount, requestsCount] = await Promise.all([
      supabase.from('users').select('id', { count: 'exact', head: true }),
      supabase.from('providers').select('id', { count: 'exact', head: true }),
      supabase.from('reviews').select('id', { count: 'exact', head: true }),
      supabase.from('requests').select('id', { count: 'exact', head: true }),
    ]);

    setStats({
      totalUsers: usersCount.count || 0,
      totalProviders: providersCount.count || 0,
      totalReviews: reviewsCount.count || 0,
      totalRequests: requestsCount.count || 0,
    });
  };

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }

  async function handleSave() {
    setSaving(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const entries = Object.entries(settings).map(([key, value]) => ({
        key,
        value: String(value),
      }));

      for (const entry of entries) {
        await supabase.from('settings' as any).upsert(entry, { onConflict: 'key' });
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        t('admin.settings.title'),
        t('admin.settings.saved'),
      );
    } catch {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        t('admin.settings.title'),
        t('admin.settings.errorSaving'),
      );
    }

    setSaving(false);
  }

  if (loading) return <LoadingScreen />;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t('admin.settings.title')}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        {/* Subtitle */}
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{t('admin.settings.subtitle')}</Text>

        {/* Warning banner */}
        <View style={[styles.warningCard, { backgroundColor: colors.warningBg, borderColor: colors.warning }]}>
          <Ionicons name="warning-outline" size={18} color={colors.warning} />
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={styles.warningTitle}>{t('admin.settings.warning')}</Text>
            <Text style={styles.warningText}>{t('admin.settings.warningText')}</Text>
          </View>
        </View>

        {/* ─── General ─── */}
        <View style={[styles.sectionHeader, { borderBottomColor: colors.border }]}>
          <Ionicons name="settings-outline" size={20} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('admin.settings.general')}</Text>
        </View>

        <View style={[styles.card, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Input
            label={t('admin.settings.siteName')}
            value={settings.siteName}
            onChangeText={(val) => setSettings((prev) => ({ ...prev, siteName: val }))}
            placeholder="Nativo"
          />
          <Input
            label={t('admin.settings.siteDescription')}
            value={settings.siteDescription}
            onChangeText={(val) => setSettings((prev) => ({ ...prev, siteDescription: val }))}
            placeholder={t('admin.settings.siteDescription')}
          />
          <Input
            label={t('admin.settings.contactEmail')}
            value={settings.contactEmail}
            onChangeText={(val) => setSettings((prev) => ({ ...prev, contactEmail: val }))}
            placeholder="support@nativo.eu"
            keyboardType="email-address"
          />
        </View>

        {/* ─── Security ─── */}
        <View style={[styles.sectionHeader, { borderBottomColor: colors.border }]}>
          <Ionicons name="shield-outline" size={20} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('admin.settings.security')}</Text>
        </View>

        <View style={[styles.card, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Input
            label={t('admin.settings.minPasswordLength')}
            value={settings.minPasswordLength}
            onChangeText={(val) => setSettings((prev) => ({ ...prev, minPasswordLength: val }))}
            placeholder="8"
            keyboardType="numeric"
          />

          <View style={[styles.toggleRow, { borderTopColor: colors.borderLight }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.toggleLabel, { color: colors.text }]}>{t('admin.settings.registration')}</Text>
              <Text style={[styles.toggleDesc, { color: colors.textMuted }]}>{t('admin.settings.registrationDesc')}</Text>
            </View>
            <Switch
              value={settings.registrationEnabled}
              onValueChange={(val) => setSettings((prev) => ({ ...prev, registrationEnabled: val }))}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.surface}
            />
          </View>

          <View style={[styles.toggleRow, { borderTopColor: colors.borderLight }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.toggleLabel, { color: colors.text }]}>{t('admin.settings.maintenanceMode')}</Text>
              <Text style={[styles.toggleDesc, { color: colors.textMuted }]}>{t('admin.settings.maintenanceModeDesc')}</Text>
            </View>
            <Switch
              value={settings.maintenanceMode}
              onValueChange={(val) => setSettings((prev) => ({ ...prev, maintenanceMode: val }))}
              trackColor={{ false: colors.border, true: colors.warning }}
              thumbColor={colors.surface}
            />
          </View>
        </View>

        {/* ─── Content ─── */}
        <View style={[styles.sectionHeader, { borderBottomColor: colors.border }]}>
          <Ionicons name="document-text-outline" size={20} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('admin.settings.content')}</Text>
        </View>

        <View style={[styles.card, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Input
            label={t('admin.settings.maxProvidersPerUser')}
            value={settings.maxProvidersPerUser}
            onChangeText={(val) => setSettings((prev) => ({ ...prev, maxProvidersPerUser: val }))}
            placeholder="1"
            keyboardType="numeric"
          />
          <Input
            label={t('admin.settings.maxImagesPerProfile')}
            value={settings.maxImagesPerProvider}
            onChangeText={(val) => setSettings((prev) => ({ ...prev, maxImagesPerProvider: val }))}
            placeholder="10"
            keyboardType="numeric"
          />

          <View style={[styles.toggleRow, { borderTopColor: colors.borderLight }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.toggleLabel, { color: colors.text }]}>{t('admin.settings.reviewModeration')}</Text>
              <Text style={[styles.toggleDesc, { color: colors.textMuted }]}>{t('admin.settings.reviewModerationDesc')}</Text>
            </View>
            <Switch
              value={settings.reviewModerationEnabled}
              onValueChange={(val) => setSettings((prev) => ({ ...prev, reviewModerationEnabled: val }))}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.surface}
            />
          </View>

          <View style={[styles.toggleRow, { borderTopColor: colors.borderLight }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.toggleLabel, { color: colors.text }]}>{t('admin.settings.autoApproveReviews')}</Text>
              <Text style={[styles.toggleDesc, { color: colors.textMuted }]}>{t('admin.settings.autoApproveReviewsDesc')}</Text>
            </View>
            <Switch
              value={settings.autoApproveReviews}
              onValueChange={(val) => setSettings((prev) => ({ ...prev, autoApproveReviews: val }))}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.surface}
            />
          </View>
        </View>

        {/* ─── Integrations ─── */}
        <View style={[styles.sectionHeader, { borderBottomColor: colors.border }]}>
          <Ionicons name="link-outline" size={20} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('admin.settings.integrations')}</Text>
        </View>

        <View style={[styles.card, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Input
            label={t('admin.settings.telegramBot')}
            value={settings.telegramBotUsername}
            onChangeText={(val) => setSettings((prev) => ({ ...prev, telegramBotUsername: val }))}
            placeholder="@nativo_bot"
          />
          <Input
            label={t('admin.settings.telegramSupport')}
            value={settings.supportTelegramUrl}
            onChangeText={(val) => setSettings((prev) => ({ ...prev, supportTelegramUrl: val }))}
            placeholder="https://t.me/nativo_support"
          />
        </View>

        {/* ─── Platform Stats ─── */}
        <View style={[styles.sectionHeader, { borderBottomColor: colors.border }]}>
          <Ionicons name="bar-chart-outline" size={20} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('admin.settings.platformStats')}</Text>
        </View>

        <View style={[styles.card, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <View style={[styles.statRow, { borderBottomColor: colors.borderLight }]}>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{t('admin.settings.users')}</Text>
            <Text style={[styles.statValue, { color: colors.text }]}>{stats.totalUsers}</Text>
          </View>
          <View style={[styles.statRow, { borderBottomColor: colors.borderLight }]}>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{t('admin.settings.providers')}</Text>
            <Text style={[styles.statValue, { color: colors.text }]}>{stats.totalProviders}</Text>
          </View>
          <View style={[styles.statRow, { borderBottomColor: colors.borderLight }]}>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{t('admin.settings.reviews')}</Text>
            <Text style={[styles.statValue, { color: colors.text }]}>{stats.totalReviews}</Text>
          </View>
          <View style={[styles.statRow, { borderBottomWidth: 0 }]}>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{t('admin.settings.requests')}</Text>
            <Text style={[styles.statValue, { color: colors.text }]}>{stats.totalRequests}</Text>
          </View>
        </View>

        {/* ─── Info card ─── */}
        <View style={[styles.infoCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Ionicons name="information-circle-outline" size={18} color={colors.textMuted} />
          <Text style={[styles.infoText, { color: colors.textMuted }]}>
            {t('admin.settings.version')}: 1.0.0 | {t('admin.settings.database')}: Supabase
          </Text>
        </View>

        {/* Spacer for save button */}
        <View style={{ height: 90 }} />
      </ScrollView>

      {/* Fixed save button */}
      <View style={[styles.saveContainer, { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Button
          title={saving ? t('admin.settings.saving') : t('admin.settings.saveSettings')}
          onPress={handleSave}
          variant="primary"
          loading={saving}
          fullWidth
        />
      </View>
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 16,
  },
  warningCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderRadius: borderRadius.xl,
    padding: 14,
    marginBottom: 20,
  },
  warningTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f59e0b',
    marginBottom: 2,
  },
  warningText: {
    fontSize: 13,
    color: '#f59e0b',
    lineHeight: 18,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginLeft: 8,
  },
  card: {
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    padding: 16,
    marginBottom: 4,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  toggleLabel: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  toggleDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  statLabel: {
    fontSize: 14,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '700',
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    padding: 14,
    marginTop: 12,
  },
  infoText: {
    fontSize: 13,
    marginLeft: 8,
  },
  saveContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
