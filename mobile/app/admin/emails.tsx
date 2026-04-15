import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, ScrollView, RefreshControl,
  TouchableOpacity, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { borderRadius, shadows, spacing } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import { EmptyState } from '@/components/layout/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nativo.de';

interface EmailTemplate {
  id: string;
  name: string;
  subject_uk: string;
  subject_de: string;
  subject_ru: string;
  subject_en: string;
  body_uk: string;
  body_de: string;
  body_ru: string;
  body_en: string;
  variables: string[];
  created_at: string;
  updated_at: string;
}

type ActiveTab = 'templates' | 'bulk';
type SendLang = 'uk' | 'de' | 'ru' | 'en';
type Audience = 'all' | 'providers' | 'custom';

interface SendResult {
  sent: number;
  errors: number;
}

export default function AdminEmailsScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('templates');

  // Template editing state
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplate | null>(null);
  const [saving, setSaving] = useState(false);

  // Bulk send state
  const [bulkTemplateId, setBulkTemplateId] = useState('');
  const [sendLanguage, setSendLanguage] = useState<SendLang>('uk');
  const [audience, setAudience] = useState<Audience>('all');
  const [customEmails, setCustomEmails] = useState('');
  const [bulkVariables, setBulkVariables] = useState<Record<string, string>>({});
  const [showPreview, setShowPreview] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<SendResult | null>(null);

  const fetchTemplates = useCallback(async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${API_URL}/api/admin/emails`, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      const { templates: fetchedTemplates } = await res.json();
      if (fetchedTemplates) setTemplates(fetchedTemplates);
    } catch {
      // silently fail
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchTemplates();
    setRefreshing(false);
  }

  // -- Template editing --

  function selectTemplateForEdit(template: EmailTemplate) {
    setSelectedTemplate({ ...template });
  }

  function updateTemplateField(field: keyof EmailTemplate, value: string) {
    if (!selectedTemplate) return;
    setSelectedTemplate({ ...selectedTemplate, [field]: value });
  }

  async function handleSaveTemplate() {
    if (!selectedTemplate) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSaving(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${API_URL}/api/admin/emails`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify(selectedTemplate),
      });

      if (res.ok) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert(t('admin.emails.templateSaved') || 'Template saved');
        setSelectedTemplate(null);
        await fetchTemplates();
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Alert.alert(t('admin.emails.saveError') || 'Error saving template');
      }
    } catch {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(t('admin.emails.saveError') || 'Error saving template');
    }
    setSaving(false);
  }

  // -- Bulk send --

  const bulkTemplate = templates.find((tmpl) => tmpl.id === bulkTemplateId) || null;

  function updateBulkVariable(key: string, value: string) {
    setBulkVariables((prev) => ({ ...prev, [key]: value }));
  }

  function resolveTemplate(text: string): string {
    let resolved = text;
    Object.entries(bulkVariables).forEach(([key, value]) => {
      resolved = resolved.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value || `{{${key}}}`);
    });
    return resolved;
  }

  function getPreviewSubject(): string {
    if (!bulkTemplate) return '';
    const subjectKey = `subject_${sendLanguage}` as keyof EmailTemplate;
    return resolveTemplate(bulkTemplate[subjectKey] as string);
  }

  function getPreviewBody(): string {
    if (!bulkTemplate) return '';
    const bodyKey = `body_${sendLanguage}` as keyof EmailTemplate;
    return resolveTemplate(bulkTemplate[bodyKey] as string);
  }

  async function handleSendBulk() {
    if (!bulkTemplate) return;

    Alert.alert(
      t('admin.emails.sendBulk') || 'Send Bulk Email',
      t('admin.emails.sending') || 'Are you sure you want to send this email campaign?',
      [
        { text: t('common.cancel') || 'Cancel', style: 'cancel' },
        {
          text: t('common.confirm') || 'Confirm',
          onPress: async () => {
            setSending(true);
            setSendResult(null);
            try {
              const { data: { session } } = await supabase.auth.getSession();
              const res = await fetch(`${API_URL}/api/admin/emails`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${session?.access_token}`,
                },
                body: JSON.stringify({
                  templateId: bulkTemplate.id,
                  language: sendLanguage,
                  audience,
                  customEmails: audience === 'custom'
                    ? customEmails.split(/[,;\n]/).map((e) => e.trim()).filter(Boolean)
                    : undefined,
                  variables: bulkVariables,
                }),
              });

              if (res.ok) {
                const result = await res.json();
                setSendResult({
                  sent: result.sent || 0,
                  errors: result.errors || 0,
                });
              } else {
                Alert.alert(t('admin.emails.sendFailed') || 'Failed to send emails');
              }
            } catch {
              Alert.alert(t('admin.emails.sendFailed') || 'Failed to send emails');
            }
            setSending(false);
          },
        },
      ],
    );
  }

  if (loading) return <LoadingScreen />;

  // -- Tab definitions --

  const tabs: { key: ActiveTab; label: string }[] = [
    { key: 'templates', label: t('admin.emails.tabTemplates') || 'Templates' },
    { key: 'bulk', label: t('admin.emails.tabBulkSend') || 'Bulk Send' },
  ];

  const languageChips: { key: SendLang; label: string }[] = [
    { key: 'uk', label: t('admin.emails.languageUkrainian') || 'UK' },
    { key: 'de', label: t('admin.emails.languageGerman') || 'DE' },
    { key: 'ru', label: t('admin.emails.languageRussian') || 'RU' },
    { key: 'en', label: t('admin.emails.languageEnglish') || 'EN' },
  ];

  const audienceChips: { key: Audience; label: string }[] = [
    { key: 'all', label: t('admin.emails.audienceAll') || 'All users' },
    { key: 'providers', label: t('admin.emails.audienceProviders') || 'All providers' },
    { key: 'custom', label: t('admin.emails.audienceCustom') || 'Custom' },
  ];

  const templateOptions = templates.map((tmpl) => ({
    label: tmpl.name,
    value: tmpl.id,
  }));

  // -- Render: Template card --

  function renderTemplateCard({ item }: { item: EmailTemplate }) {
    return (
      <TouchableOpacity
        style={[styles.card, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
        activeOpacity={0.7}
        onPress={() => selectTemplateForEdit(item)}
      >
        <View style={styles.cardRow}>
          <View style={[styles.cardIconWrap, { backgroundColor: colors.infoBg }]}>
            <Ionicons name="mail-outline" size={20} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardName, { color: colors.text }]} numberOfLines={1}>{item.name}</Text>
            <Text style={[styles.cardSubject, { color: colors.textMuted }]} numberOfLines={1}>
              {item.subject_uk || item.subject_de || item.subject_en}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </View>
        {item.variables.length > 0 && (
          <View style={styles.cardBadges}>
            {item.variables.map((v) => (
              <Badge
                key={v}
                label={`{{${v}}}`}
                color={colors.info}
                backgroundColor={colors.infoBg}
                size="sm"
              />
            ))}
          </View>
        )}
      </TouchableOpacity>
    );
  }

  // -- Render: Template edit form --

  function renderTemplateEditForm() {
    if (!selectedTemplate) return null;

    const languageSections: {
      header: string;
      subjectField: keyof EmailTemplate;
      subjectLabel: string;
      bodyField: keyof EmailTemplate;
      bodyLabel: string;
    }[] = [
      {
        header: t('admin.emails.ukrainian') || 'Українська',
        subjectField: 'subject_uk',
        subjectLabel: t('admin.emails.subjectUK') || 'Subject (UK)',
        bodyField: 'body_uk',
        bodyLabel: t('admin.emails.bodyUK') || 'Body (UK)',
      },
      {
        header: t('admin.emails.german') || 'Deutsch',
        subjectField: 'subject_de',
        subjectLabel: t('admin.emails.subjectDE') || 'Subject (DE)',
        bodyField: 'body_de',
        bodyLabel: t('admin.emails.bodyDE') || 'Body (DE)',
      },
      {
        header: t('admin.emails.russian') || 'Русский',
        subjectField: 'subject_ru',
        subjectLabel: t('admin.emails.subjectRU') || 'Subject (RU)',
        bodyField: 'body_ru',
        bodyLabel: t('admin.emails.bodyRU') || 'Body (RU)',
      },
      {
        header: t('admin.emails.english') || 'English',
        subjectField: 'subject_en',
        subjectLabel: t('admin.emails.subjectEN') || 'Subject (EN)',
        bodyField: 'body_en',
        bodyLabel: t('admin.emails.bodyEN') || 'Body (EN)',
      },
    ];

    return (
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.formContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Back to list + editing header */}
          <TouchableOpacity
            style={styles.backToListBtn}
            onPress={() => setSelectedTemplate(null)}
          >
            <Ionicons name="arrow-back" size={18} color={colors.primary} />
            <Text style={[styles.backToListText, { color: colors.primary }]}>
              {t('admin.emails.templateList') || 'Back to list'}
            </Text>
          </TouchableOpacity>

          <Text style={[styles.editingTitle, { color: colors.text }]}>
            {t('admin.emails.editing') || 'Editing'}: {selectedTemplate.name}
          </Text>

          {/* Variables hint */}
          {selectedTemplate.variables.length > 0 && (
            <View style={[styles.hintCard, shadows.sm, { backgroundColor: colors.infoBg }]}>
              <Ionicons name="information-circle-outline" size={16} color={colors.info} />
              <Text style={[styles.hintText, { color: colors.info }]}>
                {t('admin.emails.variables') || 'Available variables'}:{' '}
                {selectedTemplate.variables.map((v) => `{{${v}}}`).join(', ')}
              </Text>
            </View>
          )}

          {/* Language sections */}
          {languageSections.map((section) => (
            <View key={section.subjectField} style={[styles.langSection, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              <Text style={[styles.langHeader, { color: colors.primary }]}>{section.header}</Text>
              <Input
                label={section.subjectLabel}
                value={selectedTemplate[section.subjectField] as string}
                onChangeText={(val) => updateTemplateField(section.subjectField, val)}
                placeholder={section.subjectLabel}
              />
              <Textarea
                label={section.bodyLabel}
                value={selectedTemplate[section.bodyField] as string}
                onChangeText={(val) => updateTemplateField(section.bodyField, val)}
                numberOfLines={6}
              />
            </View>
          ))}

          {/* Save button */}
          <View style={styles.formActions}>
            <Button
              title={t('admin.emails.saveTemplate') || 'Save Template'}
              onPress={handleSaveTemplate}
              variant="primary"
              loading={saving}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // -- Render: Bulk send tab --

  function renderBulkSendTab() {
    return (
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.formContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t('admin.emails.bulkSendSettings') || 'Bulk Send Settings'}
          </Text>

          {/* Template selector */}
          <Select
            label={t('admin.emails.template') || 'Template'}
            options={templateOptions}
            value={bulkTemplateId}
            onChange={(val) => {
              setBulkTemplateId(val);
              setBulkVariables({});
              setSendResult(null);
            }}
            placeholder={t('admin.emails.selectTemplate') || 'Select a template...'}
          />

          {/* Language selector */}
          <Text style={[styles.fieldLabel, { color: colors.text }]}>
            {t('admin.emails.emailLanguage') || 'Language'}
          </Text>
          <View style={styles.chipRow}>
            {languageChips.map((lang) => {
              const active = sendLanguage === lang.key;
              return (
                <TouchableOpacity
                  key={lang.key}
                  style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.borderLight }, active && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                  onPress={() => setSendLanguage(lang.key)}
                >
                  <Text style={[styles.chipText, { color: colors.textSecondary }, active && { color: '#ffffff' }]}>
                    {lang.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Audience selector */}
          <Text style={[styles.fieldLabel, { color: colors.text }]}>
            {t('admin.emails.audience') || 'Audience'}
          </Text>
          <View style={styles.chipRow}>
            {audienceChips.map((aud) => {
              const active = audience === aud.key;
              return (
                <TouchableOpacity
                  key={aud.key}
                  style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.borderLight }, active && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                  onPress={() => setAudience(aud.key)}
                >
                  <Text style={[styles.chipText, { color: colors.textSecondary }, active && { color: '#ffffff' }]}>
                    {aud.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Custom emails */}
          {audience === 'custom' && (
            <Textarea
              label={t('admin.emails.customEmailsLabel') || 'Custom Emails'}
              value={customEmails}
              onChangeText={setCustomEmails}
              placeholder={t('admin.emails.customEmailsPlaceholder') || 'one email per line'}
              numberOfLines={4}
            />
          )}

          {/* Template variables */}
          {bulkTemplate && bulkTemplate.variables.length > 0 && (
            <View style={styles.variablesSection}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {t('admin.emails.templateVariables') || 'Template Variables'}
              </Text>
              {bulkTemplate.variables.map((variable) => (
                <Input
                  key={variable}
                  label={`{{${variable}}}`}
                  value={bulkVariables[variable] || ''}
                  onChangeText={(val) => updateBulkVariable(variable, val)}
                  placeholder={
                    (t('admin.emails.variablePlaceholder') || 'Value for {var}').replace(
                      '{var}',
                      variable,
                    )
                  }
                />
              ))}
            </View>
          )}

          {/* Preview section */}
          {bulkTemplate && (
            <View style={styles.previewSection}>
              <TouchableOpacity
                style={styles.previewToggle}
                onPress={() => setShowPreview(!showPreview)}
              >
                <Ionicons
                  name={showPreview ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={colors.primary}
                />
                <Text style={[styles.previewToggleText, { color: colors.primary }]}>
                  {showPreview
                    ? (t('admin.emails.hidePreview') || 'Hide Preview')
                    : (t('admin.emails.showPreview') || 'Show Preview')}
                </Text>
              </TouchableOpacity>

              {showPreview && (
                <View style={[styles.previewCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                  <Text style={[styles.previewTitle, { color: colors.text }]}>
                    {t('admin.emails.previewTitle') || 'Preview'}
                  </Text>
                  <Text style={[styles.previewLabel, { color: colors.textMuted }]}>
                    {t('admin.emails.previewSubject') || 'Subject'}:
                  </Text>
                  <Text style={[styles.previewSubjectText, { color: colors.text }]}>{getPreviewSubject()}</Text>
                  <View style={[styles.previewDivider, { backgroundColor: colors.borderLight }]} />
                  <Text style={[styles.previewBodyText, { color: colors.textSecondary }]}>{getPreviewBody()}</Text>
                </View>
              )}
            </View>
          )}

          {/* Send button */}
          <View style={styles.formActions}>
            <Button
              title={sending
                ? (t('admin.emails.sending') || 'Sending...')
                : (t('admin.emails.sendBulk') || 'Send Bulk Email')}
              onPress={handleSendBulk}
              variant="primary"
              loading={sending}
            />
          </View>

          {/* Send result */}
          {sendResult && (
            <View
              style={[
                styles.resultCard,
                shadows.sm,
                sendResult.errors > 0
                  ? { backgroundColor: colors.errorBg, borderColor: colors.error }
                  : { backgroundColor: colors.successBg, borderColor: colors.success },
              ]}
            >
              <View style={styles.resultRow}>
                <Ionicons
                  name={sendResult.errors > 0 ? 'warning-outline' : 'checkmark-circle-outline'}
                  size={20}
                  color={sendResult.errors > 0 ? colors.error : colors.success}
                />
                <Text style={[styles.resultText, { color: colors.success }]}>
                  {(t('admin.emails.sendSuccess') || 'Sent: {count}').replace(
                    '{count}',
                    String(sendResult.sent),
                  )}
                </Text>
              </View>
              {sendResult.errors > 0 && (
                <View style={styles.resultRow}>
                  <Ionicons name="close-circle-outline" size={20} color={colors.error} />
                  <Text style={[styles.resultText, { color: colors.error }]}>
                    {(t('admin.emails.sendErrors') || 'Errors: {count}').replace(
                      '{count}',
                      String(sendResult.errors),
                    )}
                  </Text>
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // -- Main render --

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {t('admin.emails.title') || 'Email Campaigns'}
          </Text>
          <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>
            {t('admin.emails.subtitle') || 'Templates & bulk sending'}
          </Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      {/* Tab chips */}
      <View style={styles.tabRow}>
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.borderLight }, active && { backgroundColor: colors.primary, borderColor: colors.primary }]}
              onPress={() => setActiveTab(tab.key)}
            >
              <Text style={[styles.chipText, { color: colors.textSecondary }, active && { color: '#ffffff' }]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Tab content */}
      {activeTab === 'templates' ? (
        selectedTemplate ? (
          renderTemplateEditForm()
        ) : (
          <FlatList
            data={templates}
            keyExtractor={(item) => item.id}
            renderItem={renderTemplateCard}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
            }
            ListEmptyComponent={
              <EmptyState
                icon="mail-outline"
                title={t('admin.emails.noTemplates') || 'No templates found'}
              />
            }
          />
        )
      ) : (
        renderBulkSendTab()
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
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
  headerCenter: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  headerSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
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
  list: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 32,
    flexGrow: 1,
  },
  // Template card
  card: {
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardIconWrap: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardName: {
    fontSize: 15,
    fontWeight: '600',
  },
  cardSubject: {
    fontSize: 13,
    marginTop: 2,
  },
  cardBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  // Template edit form
  formContent: {
    padding: 16,
    paddingBottom: 40,
  },
  backToListBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  backToListText: {
    fontSize: 14,
    fontWeight: '600',
  },
  editingTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  hintCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: borderRadius.lg,
    padding: 12,
    marginBottom: 16,
    gap: 8,
  },
  hintText: {
    fontSize: 13,
    flex: 1,
    lineHeight: 18,
  },
  langSection: {
    marginBottom: 16,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    padding: 16,
  },
  langHeader: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 12,
  },
  formActions: {
    marginTop: 8,
  },
  // Bulk send
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  variablesSection: {
    marginTop: 4,
  },
  // Preview
  previewSection: {
    marginBottom: 16,
  },
  previewToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  previewToggleText: {
    fontSize: 14,
    fontWeight: '600',
  },
  previewCard: {
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    padding: 16,
  },
  previewTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 12,
  },
  previewLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  previewSubjectText: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 8,
  },
  previewDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 10,
  },
  previewBodyText: {
    fontSize: 14,
    lineHeight: 20,
  },
  // Result card
  resultCard: {
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    padding: 16,
    marginTop: 16,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  resultText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
