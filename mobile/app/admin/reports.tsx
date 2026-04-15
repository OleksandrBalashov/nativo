import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, RefreshControl, TouchableOpacity, Alert, Modal, TextInput, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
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

interface Report {
  id: string;
  reporter_id: string;
  reporter?: { email: string } | null;
  reported_type: 'review' | 'provider' | 'user' | 'request';
  reported_id: string;
  reason: string;
  description: string | null;
  status: 'pending' | 'resolved' | 'dismissed';
  created_at: string;
  resolved_at: string | null;
  admin_notes: string | null;
  // Populated after fetch:
  review?: { content: string; rating: number; provider: { title: string } } | null;
  provider?: { title: string; user: { email: string } } | null;
  reported_user?: { email: string; full_name: string | null } | null;
}

type FilterStatus = 'all' | 'pending' | 'resolved' | 'dismissed';

export default function ReportsScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [adminNotes, setAdminNotes] = useState('');
  const [processing, setProcessing] = useState(false);

  const TYPE_BADGE_CONFIG: Record<Report['reported_type'], { color: string; backgroundColor: string }> = {
    review: { color: colors.info, backgroundColor: colors.infoBg },
    provider: { color: colors.primary, backgroundColor: colors.primary + '20' },
    user: { color: colors.warning, backgroundColor: colors.warningBg },
    request: { color: colors.accent, backgroundColor: colors.successBg },
  };

  const STATUS_BADGE_CONFIG: Record<Report['status'], { color: string; backgroundColor: string }> = {
    pending: { color: colors.warning, backgroundColor: colors.warningBg },
    resolved: { color: colors.success, backgroundColor: colors.successBg },
    dismissed: { color: colors.textMuted, backgroundColor: colors.borderLight },
  };

  const fetchReports = useCallback(async () => {
    let query = supabase
      .from('reports' as any)
      .select('*, reporter:users!reports_reporter_id_fkey(email)')
      .order('created_at', { ascending: false });

    if (filter !== 'all') {
      query = query.eq('status', filter);
    }

    const { data } = await query;
    if (!data) {
      setLoading(false);
      return;
    }

    // Load related entities for each report
    const enriched: Report[] = await Promise.all(
      (data as unknown as Report[]).map(async (report) => {
        const enrichedReport = { ...report };

        if (report.reported_type === 'review') {
          const { data: reviewData } = await supabase
            .from('reviews')
            .select('content, rating, provider:providers(title)' as any)
            .eq('id', report.reported_id)
            .single();
          enrichedReport.review = reviewData as any;
        } else if (report.reported_type === 'provider') {
          const { data: providerData } = await supabase
            .from('providers')
            .select('title, user:users!providers_user_id_fkey(email)')
            .eq('id', report.reported_id)
            .single();
          enrichedReport.provider = providerData as any;
        } else if (report.reported_type === 'user') {
          const { data: userData } = await supabase
            .from('users')
            .select('email, full_name')
            .eq('id', report.reported_id)
            .single();
          enrichedReport.reported_user = userData;
        }

        return enrichedReport;
      })
    );

    setReports(enriched);
    setLoading(false);
  }, [filter]);

  useEffect(() => {
    setLoading(true);
    fetchReports();
  }, [fetchReports]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchReports();
    setRefreshing(false);
  }

  function openModal(report: Report) {
    if (report.status !== 'pending') return;
    setSelectedReport(report);
    setAdminNotes(report.admin_notes || '');
    setModalVisible(true);
  }

  function closeModal() {
    setModalVisible(false);
    setSelectedReport(null);
    setAdminNotes('');
  }

  async function handleUpdateStatus(status: 'resolved' | 'dismissed') {
    if (!selectedReport) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setProcessing(true);
    const { error } = await supabase
      .from('reports' as any)
      .update({
        status,
        resolved_at: new Date().toISOString(),
        admin_notes: adminNotes || null,
      })
      .eq('id', selectedReport.id);

    setProcessing(false);

    if (error) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(t('admin.reports.errorUpdating') || 'Error updating report');
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    closeModal();
    fetchReports();
  }

  async function handleDeleteReview() {
    if (!selectedReport || selectedReport.reported_type !== 'review') return;

    Alert.alert(
      t('admin.reports.deleteReview') || 'Delete Review',
      t('admin.reports.deleteReviewConfirm') || 'Are you sure you want to delete this review? This action cannot be undone.',
      [
        { text: t('admin.reports.cancel') || 'Cancel', style: 'cancel' },
        {
          text: t('admin.reports.deleteReview') || 'Delete',
          style: 'destructive',
          onPress: async () => {
            setProcessing(true);

            const { error: deleteError } = await supabase
              .from('reviews')
              .delete()
              .eq('id', selectedReport.reported_id);

            if (deleteError) {
              setProcessing(false);
              Alert.alert(t('admin.reports.errorUpdating') || 'Error deleting review');
              return;
            }

            // Also resolve the report
            await supabase
              .from('reports' as any)
              .update({
                status: 'resolved' as const,
                resolved_at: new Date().toISOString(),
                admin_notes: adminNotes || null,
              })
              .eq('id', selectedReport.id);

            setProcessing(false);
            closeModal();
            fetchReports();
          },
        },
      ]
    );
  }

  function getTypeLabel(type: Report['reported_type']): string {
    const keyMap: Record<Report['reported_type'], string> = {
      review: 'admin.reports.typeReview',
      provider: 'admin.reports.typeProvider',
      user: 'admin.reports.typeUser',
      request: 'admin.reports.typeRequest',
    };
    return t(keyMap[type]) || type;
  }

  function getStatusLabel(status: Report['status']): string {
    const keyMap: Record<Report['status'], string> = {
      pending: 'admin.reports.statusPending',
      resolved: 'admin.reports.statusResolved',
      dismissed: 'admin.reports.statusDismissed',
    };
    return t(keyMap[status]) || status;
  }

  function getReasonLabel(reason: string): string {
    const i18nKey = `admin.reports.reasons.${reason}`;
    const translated = t(i18nKey);
    // If translation returns the key itself, use the raw reason
    return translated !== i18nKey ? translated : reason;
  }

  function formatDate(dateStr: string): string {
    const date = new Date(dateStr);
    return date.toLocaleDateString(undefined, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  if (!user?.is_admin) {
    router.back();
    return null;
  }

  if (loading) return <LoadingScreen />;

  const filters: { key: FilterStatus; label: string }[] = [
    { key: 'all', label: t('admin.reports.all') || 'All' },
    { key: 'pending', label: t('admin.reports.pending') || 'Pending' },
    { key: 'resolved', label: t('admin.reports.resolved') || 'Resolved' },
    { key: 'dismissed', label: t('admin.reports.dismissed') || 'Dismissed' },
  ];

  function renderRelatedEntity(report: Report) {
    if (report.reported_type === 'review' && report.review) {
      return (
        <View style={[styles.entityPreview, { backgroundColor: colors.borderLight }]}>
          <View style={styles.entityRow}>
            <Ionicons name="star" size={14} color={colors.warning} />
            <Text style={[styles.entityRating, { color: colors.warning }]}>{report.review.rating}/5</Text>
            {report.review.provider && (
              <Text style={[styles.entityMeta, { color: colors.textMuted }]} numberOfLines={1}>
                {report.review.provider.title}
              </Text>
            )}
          </View>
          <Text style={[styles.entityText, { color: colors.text }]} numberOfLines={1}>
            {report.review.content}
          </Text>
        </View>
      );
    }

    if (report.reported_type === 'provider' && report.provider) {
      return (
        <View style={[styles.entityPreview, { backgroundColor: colors.borderLight }]}>
          <View style={styles.entityRow}>
            <Ionicons name="briefcase-outline" size={14} color={colors.primary} />
            <Text style={[styles.entityText, { color: colors.text }]} numberOfLines={1}>
              {report.provider.title}
            </Text>
          </View>
          {report.provider.user && (
            <Text style={[styles.entityMeta, { color: colors.textMuted }]} numberOfLines={1}>
              {report.provider.user.email}
            </Text>
          )}
        </View>
      );
    }

    if (report.reported_type === 'user' && report.reported_user) {
      return (
        <View style={[styles.entityPreview, { backgroundColor: colors.borderLight }]}>
          <View style={styles.entityRow}>
            <Ionicons name="person-outline" size={14} color={colors.warning} />
            <Text style={[styles.entityText, { color: colors.text }]} numberOfLines={1}>
              {report.reported_user.full_name || report.reported_user.email}
            </Text>
          </View>
          {report.reported_user.full_name && (
            <Text style={[styles.entityMeta, { color: colors.textMuted }]} numberOfLines={1}>
              {report.reported_user.email}
            </Text>
          )}
        </View>
      );
    }

    return null;
  }

  function renderReportCard({ item }: { item: Report }) {
    const typeConfig = TYPE_BADGE_CONFIG[item.reported_type];
    const statusConfig = STATUS_BADGE_CONFIG[item.status];

    return (
      <TouchableOpacity
        style={[styles.card, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
        activeOpacity={item.status === 'pending' ? 0.7 : 1}
        onPress={() => openModal(item)}
      >
        {/* Badges row */}
        <View style={styles.badgeRow}>
          <Badge
            label={getTypeLabel(item.reported_type)}
            color={typeConfig.color}
            backgroundColor={typeConfig.backgroundColor}
            size="sm"
          />
          <Badge
            label={getStatusLabel(item.status)}
            color={statusConfig.color}
            backgroundColor={statusConfig.backgroundColor}
            size="sm"
          />
        </View>

        {/* Reporter */}
        <View style={styles.infoRow}>
          <Text style={[styles.label, { color: colors.textMuted }]}>{t('admin.reports.reporter') || 'Reporter'}:</Text>
          <Text style={[styles.infoValue, { color: colors.textSecondary }]} numberOfLines={1}>
            {item.reporter?.email || item.reporter_id}
          </Text>
        </View>

        {/* Reason */}
        <View style={styles.infoRow}>
          <Text style={[styles.label, { color: colors.textMuted }]}>{t('admin.reports.reason') || 'Reason'}:</Text>
          <Text style={[styles.reasonText, { color: colors.text }]}>{getReasonLabel(item.reason)}</Text>
        </View>

        {/* Description */}
        {item.description && (
          <Text style={[styles.description, { color: colors.textSecondary }]} numberOfLines={2}>
            {item.description}
          </Text>
        )}

        {/* Related entity */}
        {renderRelatedEntity(item)}

        {/* Date */}
        <Text style={[styles.date, { color: colors.textMuted }]}>{formatDate(item.created_at)}</Text>
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {t('admin.reports.title') || 'Reports & Moderation'}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Filter chips */}
      <FlatList
        data={filters}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.key}
        style={styles.chipRow}
        contentContainerStyle={styles.chipList}
        renderItem={({ item: chipItem }) => {
          const active = chipItem.key === filter;
          return (
            <TouchableOpacity
              style={[styles.chip, { borderColor: colors.border, backgroundColor: colors.surface }, active && { backgroundColor: colors.primary, borderColor: colors.primary }]}
              onPress={() => setFilter(chipItem.key)}
            >
              <Text style={[styles.chipText, { color: colors.textSecondary }, active && { color: '#fff', fontWeight: '600' }]}>
                {chipItem.label}
              </Text>
            </TouchableOpacity>
          );
        }}
      />

      {/* Reports list */}
      <FlatList
        data={reports}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        ListEmptyComponent={
          <EmptyState
            icon="flag-outline"
            title={t('admin.reports.empty') || 'No reports'}
            subtitle={t('admin.reports.emptySubtitle') || 'No reports match the current filter'}
          />
        }
        renderItem={renderReportCard}
      />

      {/* Resolution modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={closeModal}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={closeModal}
          >
            <TouchableOpacity
              style={[styles.modalContent, shadows.lg, { backgroundColor: colors.surface }]}
              activeOpacity={1}
              onPress={() => {}}
            >
              {/* Modal header */}
              <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {t('admin.reports.modalTitle') || 'Resolve Report'}
              </Text>

              {selectedReport && (
                <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
                  {/* Report summary in modal */}
                  <View style={[styles.modalSection, { backgroundColor: colors.background }]}>
                    <View style={styles.badgeRow}>
                      <Badge
                        label={getTypeLabel(selectedReport.reported_type)}
                        color={TYPE_BADGE_CONFIG[selectedReport.reported_type].color}
                        backgroundColor={TYPE_BADGE_CONFIG[selectedReport.reported_type].backgroundColor}
                        size="sm"
                      />
                    </View>
                    <View style={[styles.infoRow, { marginTop: spacing.sm }]}>
                      <Text style={[styles.label, { color: colors.textMuted }]}>{t('admin.reports.reason') || 'Reason'}:</Text>
                      <Text style={[styles.reasonText, { color: colors.text }]}>{getReasonLabel(selectedReport.reason)}</Text>
                    </View>
                    {selectedReport.description && (
                      <Text style={[styles.modalDescription, { color: colors.textSecondary }]}>{selectedReport.description}</Text>
                    )}
                    {renderRelatedEntity(selectedReport)}
                  </View>

                  {/* Admin notes input */}
                  <Text style={[styles.inputLabel, { color: colors.text }]}>
                    {t('admin.reports.adminNotes') || 'Admin Notes'}
                  </Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                    multiline
                    numberOfLines={4}
                    value={adminNotes}
                    onChangeText={setAdminNotes}
                    placeholder={t('admin.reports.adminNotesPlaceholder') || 'Add notes about this resolution...'}
                    placeholderTextColor={colors.textMuted}
                    textAlignVertical="top"
                  />

                  {/* Action buttons */}
                  <View style={[styles.modalActions, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                    {selectedReport.reported_type === 'review' && (
                      <Button
                        title={t('admin.reports.deleteReview') || 'Delete Review'}
                        onPress={handleDeleteReview}
                        variant="danger"
                        loading={processing}
                        fullWidth
                      />
                    )}
                    <Button
                      title={processing ? (t('admin.reports.processing') || 'Processing...') : (t('admin.reports.resolve') || 'Resolve')}
                      onPress={() => handleUpdateStatus('resolved')}
                      variant="primary"
                      loading={processing}
                      fullWidth
                    />
                    <Button
                      title={t('admin.reports.dismiss') || 'Dismiss'}
                      onPress={() => handleUpdateStatus('dismissed')}
                      variant="outline"
                      loading={processing}
                      fullWidth
                    />
                    <Button
                      title={t('admin.reports.cancel') || 'Cancel'}
                      onPress={closeModal}
                      variant="ghost"
                      fullWidth
                    />
                  </View>
                </ScrollView>
              )}
            </TouchableOpacity>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </Modal>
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
  chipRow: { flexGrow: 0, flexShrink: 0 },
  chipList: { paddingHorizontal: 16, paddingVertical: 10 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    marginRight: 8,
  },
  chipText: { fontSize: 13 },
  list: { paddingHorizontal: 16, paddingBottom: 16, flexGrow: 1 },
  card: {
    borderRadius: borderRadius.xl,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginRight: 6,
  },
  infoValue: {
    fontSize: 13,
    flex: 1,
  },
  reasonText: {
    fontSize: 13,
    fontWeight: '500',
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
    marginBottom: 4,
  },
  entityPreview: {
    borderRadius: borderRadius.md,
    padding: 10,
    marginTop: 8,
  },
  entityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  entityRating: {
    fontSize: 13,
    fontWeight: '600',
  },
  entityText: {
    fontSize: 13,
    flex: 1,
  },
  entityMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  date: {
    fontSize: 12,
    marginTop: 8,
    textAlign: 'right',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    maxHeight: '85%',
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: borderRadius.full,
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  modalSection: {
    borderRadius: borderRadius.lg,
    padding: 14,
    marginBottom: 16,
  },
  modalDescription: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  textInput: {
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    padding: 12,
    fontSize: 14,
    minHeight: 100,
    marginBottom: 16,
  },
  modalActions: {
    gap: 10,
  },
});
