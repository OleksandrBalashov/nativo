import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, ScrollView, RefreshControl, TouchableOpacity,
  Alert, Switch, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { borderRadius, shadows, spacing } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import { EmptyState } from '@/components/layout/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Button } from '@/components/ui/Button';
import * as Haptics from 'expo-haptics';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nativo.de';

interface Page {
  id: string;
  slug: string;
  title_uk: string;
  title_de: string;
  title_ru: string;
  title_en: string;
  content_uk: string;
  content_de: string;
  content_ru: string;
  content_en: string;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

type LangTab = 'uk' | 'de' | 'ru' | 'en';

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

export default function AdminPagesScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [pages, setPages] = useState<Page[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editingPage, setEditingPage] = useState<Page | null>(null);
  const [activeTab, setActiveTab] = useState<LangTab>('uk');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchPages = useCallback(async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${API_URL}/api/admin/pages`, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      const data = await res.json();
      if (Array.isArray(data)) {
        setPages(data);
      }
    } catch {
      // silent
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchPages();
  }, [fetchPages]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchPages();
    setRefreshing(false);
  }

  function openEdit(page: Page) {
    setEditingPage({ ...page });
    setActiveTab('uk');
    setSaveMessage(null);
  }

  function backToList() {
    setEditingPage(null);
    setSaveMessage(null);
  }

  function updateField(field: keyof Page, value: string | boolean) {
    setEditingPage((prev) => {
      if (!prev) return prev;
      return { ...prev, [field]: value };
    });
  }

  async function handleSave() {
    if (!editingPage) return;
    setSaving(true);
    setSaveMessage(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${API_URL}/api/admin/pages`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify(editingPage),
      });

      if (res.ok) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setSaveMessage({ type: 'success', text: t('admin.pages.saveSuccess') || 'Page saved successfully' });
        await fetchPages();
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setSaveMessage({ type: 'error', text: t('admin.pages.saveError') || 'Failed to save page' });
      }
    } catch {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setSaveMessage({ type: 'error', text: t('admin.pages.saveError') || 'Failed to save page' });
    }

    setSaving(false);
  }

  const langTabs: { key: LangTab; label: string }[] = [
    { key: 'uk', label: t('admin.pages.title_uk') || 'Українська' },
    { key: 'de', label: t('admin.pages.title_de') || 'Deutsch' },
    { key: 'ru', label: t('admin.pages.title_ru') || 'Русский' },
    { key: 'en', label: t('admin.pages.title_en') || 'English' },
  ];

  if (loading) return <LoadingScreen />;

  // ── Edit view ──
  if (editingPage) {
    const titleField = `title_${activeTab}` as keyof Page;
    const contentField = `content_${activeTab}` as keyof Page;

    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
        {/* Header */}
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={backToList} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
            {(t('admin.pages.editingPage') || 'Editing: {slug}').replace('{slug}', editingPage.slug)}
          </Text>
          <View style={{ width: 40 }} />
        </View>

        <KeyboardAvoidingView
          style={styles.keyboardView}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            style={styles.editBody}
            contentContainerStyle={styles.editContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Last updated */}
            <View style={styles.metaRow}>
              <Ionicons name="time-outline" size={14} color={colors.textMuted} />
              <Text style={[styles.metaText, { color: colors.textMuted }]}>
                {(t('admin.pages.lastUpdated') || 'Last updated: {date}').replace('{date}', formatDate(editingPage.updated_at))}
              </Text>
            </View>

            {/* Publish toggle */}
            <View style={[styles.publishCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              <View style={styles.publishRow}>
                <View style={styles.publishInfo}>
                  <Text style={[styles.publishLabel, { color: colors.text }]}>
                    {t('admin.pages.publishStatus') || 'Publish Status'}
                  </Text>
                  <Text style={[styles.publishDesc, { color: colors.textSecondary }]}>
                    {editingPage.is_published
                      ? (t('admin.pages.publishedDesc') || 'This page is visible to all users')
                      : (t('admin.pages.unpublishedDesc') || 'This page is hidden from users')}
                  </Text>
                </View>
                <Switch
                  value={editingPage.is_published}
                  onValueChange={(val) => updateField('is_published', val)}
                  trackColor={{ false: colors.border, true: colors.accent }}
                  thumbColor={colors.surface}
                />
              </View>
            </View>

            {/* Language tabs */}
            <View style={styles.chipRow}>
              {langTabs.map((tab) => (
                <TouchableOpacity
                  key={tab.key}
                  style={[
                    styles.chip,
                    { backgroundColor: colors.surface, borderColor: colors.borderLight },
                    activeTab === tab.key && { backgroundColor: colors.primary, borderColor: colors.primary },
                  ]}
                  onPress={() => setActiveTab(tab.key)}
                >
                  <Text style={[
                    styles.chipText,
                    { color: colors.textSecondary },
                    activeTab === tab.key && styles.chipTextActive,
                  ]}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Title input */}
            <Input
              label={t('admin.pages.pageTitle') || 'Title'}
              value={editingPage[titleField] as string}
              onChangeText={(val) => updateField(titleField, val)}
              placeholder={t('admin.pages.pageTitlePlaceholder') || 'Enter page title...'}
            />

            {/* Content textarea */}
            <Textarea
              label={t('admin.pages.content') || 'Content'}
              value={editingPage[contentField] as string}
              onChangeText={(val) => updateField(contentField, val)}
              placeholder={t('admin.pages.contentPlaceholder') || 'Enter page content...'}
              numberOfLines={10}
            />

            {/* Markdown hint */}
            <View style={styles.markdownHint}>
              <Ionicons name="information-circle-outline" size={14} color={colors.textMuted} />
              <Text style={[styles.markdownHintText, { color: colors.textMuted }]}>
                {t('admin.pages.markdownHelp') || 'Markdown formatting is supported'}
              </Text>
            </View>

            {/* Save feedback */}
            {saveMessage && (
              <View style={[
                styles.feedbackRow,
                saveMessage.type === 'success'
                  ? { backgroundColor: colors.successBg }
                  : { backgroundColor: colors.errorBg },
              ]}>
                <Ionicons
                  name={saveMessage.type === 'success' ? 'checkmark-circle' : 'alert-circle'}
                  size={18}
                  color={saveMessage.type === 'success' ? colors.success : colors.error}
                />
                <Text style={[
                  styles.feedbackText,
                  { color: saveMessage.type === 'success' ? colors.success : colors.error },
                ]}>
                  {saveMessage.text}
                </Text>
              </View>
            )}

            {/* Save button */}
            <Button
              title={saving
                ? (t('admin.pages.saving') || 'Saving...')
                : (t('admin.pages.save') || 'Save')}
              onPress={handleSave}
              variant="primary"
              loading={saving}
            />

            {/* Bottom spacing */}
            <View style={{ height: 40 }} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // ── List view ──
  function renderPageCard({ item }: { item: Page }) {
    return (
      <TouchableOpacity
        style={[styles.card, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
        onPress={() => openEdit(item)}
        activeOpacity={0.7}
      >
        <View style={styles.cardTop}>
          <View style={styles.cardInfo}>
            <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>{item.title_uk}</Text>
            <Text style={[styles.cardSlug, { color: colors.textMuted }]}>{item.slug}</Text>
          </View>
          <Badge
            label={item.is_published
              ? (t('admin.pages.published') || 'Published')
              : (t('admin.pages.draft') || 'Draft')}
            color={item.is_published ? '#166534' : colors.textMuted}
            backgroundColor={item.is_published ? colors.successBg : colors.borderLight}
            size="sm"
          />
        </View>

        <View style={[styles.cardFooter, { borderTopColor: colors.borderLight }]}>
          <View style={styles.cardDateRow}>
            <Ionicons name="time-outline" size={13} color={colors.textMuted} />
            <Text style={[styles.cardDate, { color: colors.textMuted }]}>
              {(t('admin.pages.updated') || 'Updated: {date}').replace('{date}', formatDate(item.updated_at))}
            </Text>
          </View>
          <View style={styles.cardEditRow}>
            <Text style={[styles.cardEditText, { color: colors.primary }]}>{t('admin.pages.edit') || 'Edit'}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.primary} />
          </View>
        </View>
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
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t('admin.pages.title') || 'Page Management'}</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Subtitle */}
      <View style={[styles.subtitleRow, { backgroundColor: colors.background }]}>
        <Text style={[styles.subtitleText, { color: colors.textSecondary }]}>
          {t('admin.pages.subtitle') || 'Manage CMS pages and their translations'}
        </Text>
      </View>

      {/* List */}
      {pages.length === 0 ? (
        <EmptyState
          icon="document-text-outline"
          title={t('admin.pages.noPages') || 'No pages found'}
        />
      ) : (
        <FlatList
          data={pages}
          keyExtractor={(item) => item.id}
          renderItem={renderPageCard}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
        />
      )}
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
    flex: 1,
    textAlign: 'center',
  },
  subtitleRow: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  subtitleText: {
    fontSize: 14,
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },

  // ── Card styles ──
  card: {
    borderRadius: borderRadius.xl,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  cardInfo: {
    flex: 1,
    marginRight: 10,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  cardSlug: {
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  cardDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cardDate: {
    fontSize: 12,
  },
  cardEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  cardEditText: {
    fontSize: 13,
    fontWeight: '600',
  },

  // ── Edit view styles ──
  keyboardView: {
    flex: 1,
  },
  editBody: {
    flex: 1,
  },
  editContent: {
    padding: 16,
    paddingBottom: 40,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
  },
  metaText: {
    fontSize: 13,
  },

  // ── Publish card ──
  publishCard: {
    borderRadius: borderRadius.xl,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
  },
  publishRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  publishInfo: {
    flex: 1,
    marginRight: 12,
  },
  publishLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  publishDesc: {
    fontSize: 13,
    lineHeight: 18,
  },

  // ── Language tab chips ──
  chipRow: {
    flexDirection: 'row',
    marginBottom: 16,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#ffffff',
  },

  // ── Markdown hint ──
  markdownHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
    marginTop: -8,
  },
  markdownHintText: {
    fontSize: 12,
  },

  // ── Save feedback ──
  feedbackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: borderRadius.lg,
    marginBottom: 16,
  },
  feedbackText: {
    fontSize: 14,
    fontWeight: '500',
  },
});
