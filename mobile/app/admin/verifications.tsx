import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, RefreshControl,
  TouchableOpacity, Alert, TextInput, ScrollView,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import * as Haptics from 'expo-haptics';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { borderRadius, shadows, spacing } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import { EmptyState } from '@/components/layout/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nativo.de';

interface Verification {
  id: string;
  user_id: string;
  title: string;
  verification_status: string;
  gewerbe_url: string | null;
  id_url: string | null;
  passport_photo_url: string | null;
  passport_first_name: string | null;
  passport_last_name: string | null;
  passport_dob: string | null;
  passport_number: string | null;
  ocr_match_score: number | null;
  ocr_field_scores: {
    firstName?: number;
    lastName?: number;
    dob?: number;
    passportNumber?: number;
  } | null;
  verification_submitted_at: string | null;
  users: { email: string; full_name: string | null } | null;
}

function getOcrColor(
  score: number | null,
  colors: any,
): { color: string; backgroundColor: string; label: string } {
  if (score === null || score === undefined) {
    return { color: colors.textMuted, backgroundColor: colors.borderLight, label: 'N/A' };
  }
  if (score >= 80) {
    return { color: '#166534', backgroundColor: colors.successBg, label: 'ocrHighMatch' };
  }
  if (score >= 50) {
    return { color: '#92400e', backgroundColor: colors.warningBg, label: 'ocrMediumMatch' };
  }
  return { color: '#991b1b', backgroundColor: colors.errorBg, label: 'ocrLowMatch' };
}

function formatDate(dateStr: string | null, locale = 'en-US'): string {
  if (!dateStr) return '---';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

export default function AdminVerifications() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { t, language } = useTranslation();
  const locale = ({ uk: 'uk-UA', de: 'de-DE', ru: 'ru-RU', en: 'en-US' } as Record<string, string>)[language] || 'en-US';
  const [verifications, setVerifications] = useState<Verification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const fetchVerifications = useCallback(async () => {
    const { data, error } = await supabase
      .from('providers')
      .select(`
        id, user_id, title, verification_status, gewerbe_url, id_url,
        passport_photo_url, passport_first_name, passport_last_name,
        passport_dob, passport_number, ocr_match_score, ocr_field_scores,
        verification_submitted_at,
        users!providers_user_id_fkey(email, full_name)
      `)
      .eq('verification_status', 'pending')
      .order('verification_submitted_at', { ascending: true });

    if (!error && data) {
      setVerifications(data as unknown as Verification[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchVerifications();
  }, [fetchVerifications]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchVerifications();
    setRefreshing(false);
  }

  if (!user?.is_admin) {
    router.back();
    return null;
  }

  if (loading) return <LoadingScreen />;

  const selected = selectedId
    ? verifications.find((v) => v.id === selectedId) ?? null
    : null;

  async function handleAction(providerId: string, status: 'approved' | 'rejected') {
    if (status === 'rejected' && !rejectionReason.trim()) {
      Alert.alert(
        t('admin.verifications.reject') || 'Reject',
        t('admin.verifications.rejectionRequired') || 'Please provide a rejection reason.',
      );
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setActionLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${API_URL}/api/admin/verification`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          providerId,
          status,
          reason: status === 'rejected' ? rejectionReason.trim() : undefined,
        }),
      });

      if (res.ok) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setSelectedId(null);
        setRejectionReason('');
        await fetchVerifications();
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        const body = await res.json().catch(() => ({}));
        Alert.alert(
          t('admin.verifications.error') || 'Error',
          body.message || t('admin.verifications.actionFailed') || 'Action failed.',
        );
      }
    } catch (err) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        t('admin.verifications.error') || 'Error',
        t('admin.verifications.actionFailed') || 'Action failed.',
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function openDocument(url: string | null) {
    if (!url) return;
    await WebBrowser.openBrowserAsync(url);
  }

  // ─── Detail View ───────────────────────────────────────────────────
  if (selected) {
    const ocr = getOcrColor(selected.ocr_match_score, colors);
    const fieldScores = selected.ocr_field_scores;

    const passportRows: { labelKey: string; value: string | null; score?: number }[] = [
      { labelKey: 'firstName', value: selected.passport_first_name, score: fieldScores?.firstName },
      { labelKey: 'lastName', value: selected.passport_last_name, score: fieldScores?.lastName },
      { labelKey: 'dob', value: selected.passport_dob, score: fieldScores?.dob },
      { labelKey: 'passportNumber', value: selected.passport_number, score: fieldScores?.passportNumber },
    ];

    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <TouchableOpacity
            onPress={() => { setSelectedId(null); setRejectionReason(''); }}
            style={styles.backBtn}
          >
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>{selected.title}</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.detailContent}
        >
          {/* Provider info */}
          <View style={[styles.card, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Text style={[styles.cardSectionTitle, { color: colors.text }]}>
              {t('admin.verifications.providerInfo') || 'Provider Info'}
            </Text>
            <View style={[styles.infoRow, { borderBottomColor: colors.borderLight }]}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>{t('admin.verifications.title') || 'Title'}</Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>{selected.title}</Text>
            </View>
            <View style={[styles.infoRow, { borderBottomColor: colors.borderLight }]}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>{t('admin.verifications.email') || 'Email'}</Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>{selected.users?.email || '---'}</Text>
            </View>
            <View style={[styles.infoRow, { borderBottomColor: colors.borderLight }]}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>{t('admin.verifications.name') || 'Name'}</Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>{selected.users?.full_name || '---'}</Text>
            </View>
            <View style={[styles.infoRow, { borderBottomColor: colors.borderLight }]}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>{t('admin.verifications.submitted') || 'Submitted'}</Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>{formatDate(selected.verification_submitted_at, locale)}</Text>
            </View>
          </View>

          {/* Documents */}
          <View style={[styles.card, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Text style={[styles.cardSectionTitle, { color: colors.text }]}>
              {t('admin.verifications.documents') || 'Documents'}
            </Text>
            <View style={styles.docButtons}>
              <TouchableOpacity
                style={[
                  styles.docButton,
                  selected.gewerbe_url
                    ? { backgroundColor: colors.infoBg, borderWidth: 1, borderColor: colors.primary + '30' }
                    : { backgroundColor: colors.borderLight, borderWidth: 1, borderColor: colors.border },
                ]}
                onPress={() => openDocument(selected.gewerbe_url)}
                disabled={!selected.gewerbe_url}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="document-text-outline"
                  size={20}
                  color={selected.gewerbe_url ? colors.primary : colors.textMuted}
                />
                <Text
                  style={[
                    styles.docButtonText,
                    { color: selected.gewerbe_url ? colors.primary : colors.textMuted },
                  ]}
                >
                  {t('admin.verifications.gewerbeschein') || 'View Gewerbeschein'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.docButton,
                  selected.id_url
                    ? { backgroundColor: colors.infoBg, borderWidth: 1, borderColor: colors.primary + '30' }
                    : { backgroundColor: colors.borderLight, borderWidth: 1, borderColor: colors.border },
                ]}
                onPress={() => openDocument(selected.id_url)}
                disabled={!selected.id_url}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="card-outline"
                  size={20}
                  color={selected.id_url ? colors.primary : colors.textMuted}
                />
                <Text
                  style={[
                    styles.docButtonText,
                    { color: selected.id_url ? colors.primary : colors.textMuted },
                  ]}
                >
                  {t('admin.verifications.idDocument') || 'View ID'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* OCR Overall Score */}
          <View style={[styles.card, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <View style={styles.ocrHeader}>
              <Text style={[styles.cardSectionTitle, { color: colors.text }]}>
                {t('admin.verifications.ocrScore') || 'OCR Score'}
              </Text>
              <Badge
                label={
                  selected.ocr_match_score !== null
                    ? `${selected.ocr_match_score}% - ${t(`admin.verifications.${ocr.label}`) || ocr.label}`
                    : 'N/A'
                }
                color={ocr.color}
                backgroundColor={ocr.backgroundColor}
                size="sm"
              />
            </View>
          </View>

          {/* Passport Data */}
          <View style={[styles.card, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Text style={[styles.cardSectionTitle, { color: colors.text }]}>
              {t('admin.verifications.passportData') || 'Passport Data'}
            </Text>
            {passportRows.map((row) => {
              const fieldOcr = getOcrColor(row.score ?? null, colors);
              return (
                <View key={row.labelKey} style={[styles.passportRow, { borderBottomColor: colors.borderLight }]}>
                  <Text style={[styles.passportLabel, { color: colors.textSecondary }]}>
                    {t(`admin.verifications.${row.labelKey}`) || row.labelKey}
                  </Text>
                  <View style={styles.passportValueRow}>
                    <Text style={[styles.passportValue, { color: colors.text }]}>{row.value || '---'}</Text>
                    <Badge
                      label={row.score !== undefined ? `${row.score}%` : 'N/A'}
                      color={fieldOcr.color}
                      backgroundColor={fieldOcr.backgroundColor}
                      size="sm"
                    />
                  </View>
                </View>
              );
            })}
          </View>

          {/* Rejection Reason */}
          <View style={[styles.card, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Text style={[styles.cardSectionTitle, { color: colors.text }]}>
              {t('admin.verifications.rejectionReason') || 'Rejection Reason'}
            </Text>
            <TextInput
              style={[styles.textInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
              value={rejectionReason}
              onChangeText={setRejectionReason}
              placeholder={t('admin.verifications.rejectionPlaceholder') || 'Enter reason for rejection...'}
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>

          {/* Action Buttons */}
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.success }]}
              onPress={() => handleAction(selected.id, 'approved')}
              disabled={actionLoading}
              activeOpacity={0.7}
            >
              <Ionicons name="checkmark-circle" size={20} color="#fff" />
              <Text style={styles.actionBtnText}>
                {t('admin.verifications.approve') || 'Approve'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.error }]}
              onPress={() => handleAction(selected.id, 'rejected')}
              disabled={actionLoading}
              activeOpacity={0.7}
            >
              <Ionicons name="close-circle" size={20} color="#fff" />
              <Text style={styles.actionBtnText}>
                {t('admin.verifications.reject') || 'Reject'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: 32 }} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── List View ─────────────────────────────────────────────────────
  function renderItem({ item }: { item: Verification }) {
    const ocr = getOcrColor(item.ocr_match_score, colors);
    return (
      <TouchableOpacity
        style={[styles.listCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
        onPress={() => setSelectedId(item.id)}
        activeOpacity={0.7}
      >
        <View style={styles.listCardHeader}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.listCardTitle, { color: colors.text }]} numberOfLines={1}>{item.title}</Text>
            <Text style={[styles.listCardSubtitle, { color: colors.textSecondary }]} numberOfLines={1}>
              {item.users?.full_name || item.users?.email || '---'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </View>

        <View style={styles.badgeRow}>
          <Badge
            label={t('admin.verifications.gewerbeschein') || 'Gewerbe'}
            color={item.gewerbe_url ? '#166534' : colors.textMuted}
            backgroundColor={item.gewerbe_url ? colors.successBg : colors.borderLight}
            size="sm"
          />
          <Badge
            label={t('admin.verifications.idDocument') || 'ID'}
            color={item.id_url ? '#166534' : colors.textMuted}
            backgroundColor={item.id_url ? colors.successBg : colors.borderLight}
            size="sm"
          />
          <Badge
            label={
              item.ocr_match_score !== null
                ? `${t('admin.verifications.ocrScore') || 'OCR'}: ${item.ocr_match_score}%`
                : `${t('admin.verifications.ocrScore') || 'OCR'}: N/A`
            }
            color={ocr.color}
            backgroundColor={ocr.backgroundColor}
            size="sm"
          />
        </View>

        {item.verification_submitted_at && (
          <Text style={[styles.listCardDate, { color: colors.textMuted }]}>
            {t('admin.verifications.submitted') || 'Submitted'}: {formatDate(item.verification_submitted_at, locale)}
          </Text>
        )}
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {t('admin.verifications.title') || 'Verifications'}
          </Text>
          {verifications.length > 0 && (
            <Badge
              label={`${verifications.length} ${t('admin.verifications.pendingCount') || 'pending'}`}
              color="#92400e"
              backgroundColor={colors.warningBg}
              size="sm"
              style={{ marginLeft: 8 }}
            />
          )}
        </View>
        <View style={{ width: 40 }} />
      </View>

      <FlatList
        data={verifications}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.listContent,
          verifications.length === 0 && { flex: 1 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
        ListEmptyComponent={
          <EmptyState
            icon="shield-checkmark-outline"
            title={t('admin.verifications.noPending') || 'No pending verifications'}
            subtitle={t('admin.verifications.noPendingDesc') || 'All provider verifications have been processed.'}
          />
        }
      />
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
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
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
  listContent: {
    padding: 16,
    gap: 10,
  },
  listCard: {
    borderRadius: borderRadius.xl,
    padding: 16,
    borderWidth: 1,
  },
  listCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  listCardTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  listCardSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  listCardDate: {
    fontSize: 12,
  },

  // ─── Detail styles ─────────────────────────────────────────────
  detailContent: {
    padding: 16,
    gap: 12,
  },
  card: {
    borderRadius: borderRadius.xl,
    padding: 16,
    borderWidth: 1,
  },
  cardSectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  infoLabel: {
    fontSize: 14,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '500',
    maxWidth: '60%',
    textAlign: 'right',
  },
  docButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  docButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: borderRadius.lg,
    gap: 8,
  },
  docButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  ocrHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: -4,
  },
  passportRow: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  passportLabel: {
    fontSize: 13,
    marginBottom: 4,
  },
  passportValueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  passportValue: {
    fontSize: 15,
    fontWeight: '500',
  },
  textInput: {
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: 12,
    fontSize: 14,
    minHeight: 100,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: borderRadius.xl,
  },
  actionBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
});
