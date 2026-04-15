import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, RefreshControl, TouchableOpacity,
  Alert, Modal, Switch, ScrollView, KeyboardAvoidingView, Platform,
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
import { Button } from '@/components/ui/Button';

interface Category {
  id: number;
  slug: string;
  name_uk: string;
  name_ru: string;
  name_de: string;
  name_en: string | null;
  icon: string | null;
  parent_id: number | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  provider_count?: number;
}

interface FormData {
  slug: string;
  name_uk: string;
  name_ru: string;
  name_de: string;
  name_en: string;
  icon: string;
  sort_order: string;
  is_active: boolean;
}

const emptyForm: FormData = {
  slug: '',
  name_uk: '',
  name_ru: '',
  name_de: '',
  name_en: '',
  icon: '',
  sort_order: '0',
  is_active: true,
};

export default function AdminCategories() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormData>(emptyForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchCategories = useCallback(async () => {
    const [catRes, provRes] = await Promise.all([
      supabase.from('categories').select('*').order('sort_order', { ascending: true }),
      supabase.from('providers').select('category_id').eq('is_active', true),
    ]);

    const cats: Category[] = catRes.data || [];
    const provs = provRes.data || [];

    const countMap: Record<number, number> = {};
    provs.forEach((p: { category_id: number }) => {
      countMap[p.category_id] = (countMap[p.category_id] || 0) + 1;
    });

    const enriched = cats.map((cat) => ({
      ...cat,
      provider_count: countMap[cat.id] || 0,
    }));

    setCategories(enriched);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchCategories();
    setRefreshing(false);
  }

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setFormError('');
    setModalVisible(true);
  }

  function openEdit(category: Category) {
    setEditingId(category.id);
    setForm({
      slug: category.slug,
      name_uk: category.name_uk,
      name_ru: category.name_ru,
      name_de: category.name_de,
      name_en: category.name_en || '',
      icon: category.icon || '',
      sort_order: String(category.sort_order),
      is_active: category.is_active,
    });
    setFormError('');
    setModalVisible(true);
  }

  function closeModal() {
    setModalVisible(false);
    setEditingId(null);
    setForm(emptyForm);
    setFormError('');
  }

  async function handleSave() {
    if (!form.slug.trim() || !form.name_uk.trim() || !form.name_ru.trim() || !form.name_de.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setFormError(t('admin.categories.errorRequiredFields'));
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSaving(true);
    setFormError('');

    const payload = {
      slug: form.slug.trim(),
      name_uk: form.name_uk.trim(),
      name_ru: form.name_ru.trim(),
      name_de: form.name_de.trim(),
      name_en: form.name_en.trim() || null,
      icon: form.icon.trim() || null,
      sort_order: Number(form.sort_order) || 0,
      is_active: form.is_active,
    };

    if (editingId) {
      const { error } = await supabase.from('categories').update(payload).eq('id', editingId);
      if (error) {
        setFormError(t('admin.categories.errorUpdating'));
        setSaving(false);
        return;
      }
    } else {
      const { error } = await supabase.from('categories').insert(payload);
      if (error) {
        setFormError(t('admin.categories.errorCreating'));
        setSaving(false);
        return;
      }
    }

    setSaving(false);
    closeModal();
    await fetchCategories();
  }

  async function handleToggleActive(category: Category) {
    const { error } = await supabase
      .from('categories')
      .update({ is_active: !category.is_active })
      .eq('id', category.id);

    if (!error) {
      await fetchCategories();
    }
  }

  async function handleMoveUp(index: number) {
    if (index <= 0) return;
    const current = categories[index];
    const above = categories[index - 1];

    await Promise.all([
      supabase.from('categories').update({ sort_order: above.sort_order }).eq('id', current.id),
      supabase.from('categories').update({ sort_order: current.sort_order }).eq('id', above.id),
    ]);

    await fetchCategories();
  }

  async function handleMoveDown(index: number) {
    if (index >= categories.length - 1) return;
    const current = categories[index];
    const below = categories[index + 1];

    await Promise.all([
      supabase.from('categories').update({ sort_order: below.sort_order }).eq('id', current.id),
      supabase.from('categories').update({ sort_order: current.sort_order }).eq('id', below.id),
    ]);

    await fetchCategories();
  }

  if (loading) return <LoadingScreen />;

  const activeCount = categories.filter((c) => c.is_active).length;
  const totalCountText = (t('admin.categories.totalCount') || 'Total: {total} categories ({active} active)')
    .replace('{total}', String(categories.length))
    .replace('{active}', String(activeCount));

  function renderCategory({ item, index }: { item: Category; index: number }) {
    return (
      <TouchableOpacity
        style={[styles.card, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
        onPress={() => openEdit(item)}
        activeOpacity={0.7}
      >
        <View style={styles.cardContent}>
          <View style={styles.cardLeft}>
            <Text style={styles.cardIcon}>{item.icon || '📁'}</Text>
            <View style={styles.cardInfo}>
              <Text style={[styles.cardSlug, { color: colors.textMuted }]}>{item.slug}</Text>
              <Text style={[styles.cardNameUk, { color: colors.text }]} numberOfLines={1}>{item.name_uk}</Text>
              <Text style={[styles.cardNameDe, { color: colors.textSecondary }]} numberOfLines={1}>{item.name_de}</Text>
              <View style={styles.cardBadges}>
                <Badge
                  label={`${item.provider_count || 0}`}
                  color={colors.primary}
                  backgroundColor={colors.infoBg}
                  size="sm"
                />
                <Badge
                  label={item.is_active
                    ? (t('admin.categories.statusActive') || 'Active')
                    : (t('admin.categories.statusInactive') || 'Inactive')}
                  color={item.is_active ? '#166534' : colors.textMuted}
                  backgroundColor={item.is_active ? colors.successBg : colors.borderLight}
                  size="sm"
                />
              </View>
            </View>
          </View>
          <View style={styles.cardActions}>
            <TouchableOpacity
              onPress={() => handleMoveUp(index)}
              style={[styles.reorderBtn, { backgroundColor: colors.borderLight }, index === 0 && styles.reorderBtnDisabled]}
              disabled={index === 0}
            >
              <Ionicons
                name="chevron-up"
                size={20}
                color={index === 0 ? colors.borderLight : colors.textMuted}
              />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleMoveDown(index)}
              style={[styles.reorderBtn, { backgroundColor: colors.borderLight }, index === categories.length - 1 && styles.reorderBtnDisabled]}
              disabled={index === categories.length - 1}
            >
              <Ionicons
                name="chevron-down"
                size={20}
                color={index === categories.length - 1 ? colors.borderLight : colors.textMuted}
              />
            </TouchableOpacity>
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
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t('admin.categories.title') || 'Categories'}</Text>
        <TouchableOpacity onPress={openCreate} style={styles.addBtn}>
          <Ionicons name="add" size={26} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Total count */}
      <View style={[styles.countRow, { backgroundColor: colors.background }]}>
        <Text style={[styles.countText, { color: colors.textSecondary }]}>{totalCountText}</Text>
      </View>

      {/* List */}
      {categories.length === 0 ? (
        <EmptyState
          icon="grid-outline"
          title={t('admin.categories.noCategories') || 'No categories yet'}
          actionLabel={t('admin.categories.addCategory') || 'Add category'}
          onAction={openCreate}
        />
      ) : (
        <FlatList
          data={categories}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderCategory}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
        />
      )}

      {/* Modal */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="fullScreen">
        <SafeAreaView style={[styles.modalSafe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
          <KeyboardAvoidingView
            style={styles.modalKeyboard}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            {/* Modal header */}
            <View style={[styles.modalHeader, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
              <TouchableOpacity onPress={closeModal} style={styles.backBtn}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
              <Text style={[styles.headerTitle, { color: colors.text }]}>
                {editingId
                  ? (t('admin.categories.editCategory') || 'Edit category')
                  : (t('admin.categories.newCategory') || 'New category')}
              </Text>
              <View style={{ width: 40 }} />
            </View>

            <ScrollView
              style={styles.modalBody}
              contentContainerStyle={styles.modalContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Input
                label={t('admin.categories.slug') || 'Slug'}
                value={form.slug}
                onChangeText={(val) => setForm((f) => ({ ...f, slug: val }))}
                placeholder="e.g. medical"
                autoCapitalize="none"
              />

              <Input
                label={t('admin.categories.icon') || 'Icon'}
                value={form.icon}
                onChangeText={(val) => setForm((f) => ({ ...f, icon: val }))}
                placeholder="e.g. 🏥"
              />

              <Input
                label={t('admin.categories.nameUk') || 'Name (UK)'}
                value={form.name_uk}
                onChangeText={(val) => setForm((f) => ({ ...f, name_uk: val }))}
                placeholder="Назва українською"
              />

              <Input
                label={t('admin.categories.nameRu') || 'Name (RU)'}
                value={form.name_ru}
                onChangeText={(val) => setForm((f) => ({ ...f, name_ru: val }))}
                placeholder="Название на русском"
              />

              <Input
                label={t('admin.categories.nameDe') || 'Name (DE)'}
                value={form.name_de}
                onChangeText={(val) => setForm((f) => ({ ...f, name_de: val }))}
                placeholder="Name auf Deutsch"
              />

              <Input
                label={t('admin.categories.nameEn') || 'Name (EN)'}
                value={form.name_en}
                onChangeText={(val) => setForm((f) => ({ ...f, name_en: val }))}
                placeholder="Name in English"
              />

              <Input
                label={t('admin.categories.sortOrder') || 'Sort order'}
                value={form.sort_order}
                onChangeText={(val) => setForm((f) => ({ ...f, sort_order: val }))}
                placeholder="0"
                keyboardType="numeric"
              />

              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>{t('admin.categories.active') || 'Active'}</Text>
                <Switch
                  value={form.is_active}
                  onValueChange={(val) => setForm((f) => ({ ...f, is_active: val }))}
                  trackColor={{ false: colors.border, true: colors.accent }}
                  thumbColor={colors.surface}
                />
              </View>

              {formError ? <Text style={styles.formError}>{formError}</Text> : null}

              <View style={styles.modalActions}>
                <Button
                  title={editingId
                    ? (t('admin.categories.save') || 'Save')
                    : (t('admin.categories.create') || 'Create')}
                  onPress={handleSave}
                  variant="primary"
                  loading={saving}
                  fullWidth
                />
                <View style={{ height: 12 }} />
                <Button
                  title={t('admin.categories.cancel') || 'Cancel'}
                  onPress={closeModal}
                  variant="outline"
                  fullWidth
                />
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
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
  addBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countRow: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  countText: {
    fontSize: 14,
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  card: {
    borderRadius: borderRadius.xl,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  cardIcon: {
    fontSize: 32,
    marginRight: 12,
    marginTop: 2,
  },
  cardInfo: {
    flex: 1,
  },
  cardSlug: {
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    marginBottom: 2,
  },
  cardNameUk: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 1,
  },
  cardNameDe: {
    fontSize: 14,
    marginBottom: 6,
  },
  cardBadges: {
    flexDirection: 'row',
    gap: 6,
  },
  cardActions: {
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  reorderBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.md,
    marginVertical: 2,
  },
  reorderBtnDisabled: {
    opacity: 0.3,
  },
  modalSafe: {
    flex: 1,
  },
  modalKeyboard: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalBody: {
    flex: 1,
  },
  modalContent: {
    padding: 16,
    paddingBottom: 40,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    marginBottom: 16,
  },
  switchLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  formError: {
    fontSize: 14,
    color: '#ef4444',
    marginBottom: 16,
    textAlign: 'center',
  },
  modalActions: {
    marginTop: 8,
  },
});
