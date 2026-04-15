import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, KeyboardAvoidingView,
  Platform, Switch, Alert, Image, TouchableOpacity,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { GERMAN_CITIES } from '@/lib/constants';
import { getCategoryName } from '@/lib/utils';
import { pickImages, uploadImages } from '@/lib/storage';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import type { Category, Request } from '@/lib/types';

export default function EditRequestScreen() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language } = useTranslation();
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [city, setCity] = useState('');
  const [budgetFrom, setBudgetFrom] = useState('');
  const [budgetTo, setBudgetTo] = useState('');
  const [deadline, setDeadline] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [isUrgent, setIsUrgent] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [request, setRequest] = useState<Request | null>(null);

  useEffect(() => {
    supabase.from('categories').select('*').eq('is_active', true).order('sort_order')
      .then(({ data }) => { if (data) setCategories(data); });
  }, []);

  useEffect(() => {
    if (!id) return;
    async function fetchRequest() {
      const { data, error: fetchError } = await supabase
        .from('requests')
        .select('*')
        .eq('id', id)
        .single();

      if (fetchError || !data) {
        setError(t('requests.edit.notFound') || 'Request not found');
        setLoading(false);
        return;
      }

      const req = data as Request;
      setRequest(req);
      setTitle(req.title);
      setDescription(req.description);
      setCategoryId(String(req.category_id));
      setCity(req.city);
      setBudgetFrom(req.budget_from ? String(req.budget_from) : '');
      setBudgetTo(req.budget_to ? String(req.budget_to) : '');
      setDeadline(req.deadline ? new Date(req.deadline) : null);
      setIsUrgent(req.is_urgent);
      setImages(req.images || []);
      setLoading(false);
    }
    fetchRequest();
  }, [id]);

  const categoryOptions = categories.map((c) => ({
    label: getCategoryName(c, language),
    value: String(c.id),
  }));

  const cityOptions = GERMAN_CITIES.map((c) => ({ label: c, value: c }));

  async function handleAddImages() {
    const uris = await pickImages(5 - images.length);
    if (uris.length > 0) setImages([...images, ...uris]);
  }

  function removeImage(index: number) {
    setImages(images.filter((_, i) => i !== index));
  }

  async function handleSave() {
    setError('');
    if (!title.trim() || !description.trim() || !categoryId || !city) {
      setError(t('requests.create.fillRequired') || 'Please fill in all required fields');
      return;
    }
    if (!user || !request) return;

    if (request.status !== 'open') {
      setError(t('requests.edit.notEditable') || 'Only open requests can be edited');
      return;
    }

    setSaving(true);
    try {
      // Upload any new local images (local URIs start with file://)
      const existingUrls = images.filter((uri) => !uri.startsWith('file://'));
      const newLocalUris = images.filter((uri) => uri.startsWith('file://'));
      let newUrls: string[] = [];

      if (newLocalUris.length > 0) {
        const results = await uploadImages(newLocalUris, 'requests', user.id);
        newUrls = results.filter((r) => r.url).map((r) => r.url);
      }

      const allImages = [...existingUrls, ...newUrls];

      const { error: updateError } = await supabase.from('requests').update({
        title: title.trim(),
        description: description.trim(),
        category_id: Number(categoryId),
        city,
        budget_from: budgetFrom ? Number(budgetFrom) : null,
        budget_to: budgetTo ? Number(budgetTo) : null,
        deadline: deadline?.toISOString().split('T')[0] || null,
        is_urgent: isUrgent,
        images: allImages.length > 0 ? allImages : null,
      }).eq('id', id);

      if (updateError) throw updateError;

      Alert.alert(
        t('requests.edit.success') || 'Saved',
        t('requests.edit.updated') || 'Your request has been updated',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (err: any) {
      setError(err.message || 'Failed to update request');
    } finally {
      setSaving(false);
    }
  }

  function handleDelete() {
    Alert.alert(
      t('requests.edit.deleteTitle') || 'Delete Request',
      t('requests.edit.deleteMessage') || 'Are you sure you want to delete this request? This action cannot be undone.',
      [
        { text: t('common.cancel') || 'Cancel', style: 'cancel' },
        {
          text: t('requests.edit.deleteConfirm') || 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              const { error: deleteError } = await supabase
                .from('requests')
                .delete()
                .eq('id', id);

              if (deleteError) throw deleteError;

              Alert.alert(
                t('requests.edit.deleted') || 'Deleted',
                t('requests.edit.deletedMessage') || 'Your request has been deleted',
                [{ text: 'OK', onPress: () => router.replace('/(tabs)/requests') }]
              );
            } catch (err: any) {
              setError(err.message || 'Failed to delete request');
              setDeleting(false);
            }
          },
        },
      ]
    );
  }

  if (loading) return <LoadingScreen />;

  if (!request) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ headerShown: true, title: t('requests.edit.title') || 'Edit Request', headerBackTitle: t('common.back') || 'Back', headerLeft: () => (<TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>) }} />
        <View style={styles.emptyContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.textMuted} />
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>{t('requests.edit.notFound') || 'Request not found'}</Text>
        </View>
      </View>
    );
  }

  if (request.status !== 'open') {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ headerShown: true, title: t('requests.edit.title') || 'Edit Request', headerBackTitle: t('common.back') || 'Back', headerLeft: () => (<TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>) }} />
        <View style={styles.emptyContainer}>
          <Ionicons name="lock-closed-outline" size={48} color={colors.textMuted} />
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>{t('requests.edit.notEditable') || 'Only open requests can be edited'}</Text>
          <Button
            title={t('common.back') || 'Go Back'}
            onPress={() => router.back()}
            variant="outline"
            style={{ marginTop: 16 }}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: true, title: t('requests.edit.title') || 'Edit Request', headerBackTitle: t('common.back') || 'Back' }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView keyboardDismissMode="on-drag" contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {error ? (
            <View style={[styles.errorBox, { backgroundColor: colors.errorBg }]}>
              <Ionicons name="alert-circle" size={18} color={colors.error} />
              <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
            </View>
          ) : null}

          <Input
            label={t('requests.create.titleLabel') || 'Title'}
            placeholder={t('requests.create.titlePlaceholder') || 'What service do you need?'}
            value={title}
            onChangeText={setTitle}
            required
          />

          <Textarea
            label={t('requests.create.descriptionLabel') || 'Description'}
            placeholder={t('requests.create.descriptionPlaceholder') || 'Describe what you need in detail...'}
            value={description}
            onChangeText={setDescription}
            maxLength={2000}
            required
          />

          <Select
            label={t('requests.create.category') || 'Category'}
            placeholder={t('requests.create.selectCategory') || 'Select category'}
            options={categoryOptions}
            value={categoryId}
            onChange={setCategoryId}
            required
          />

          <Select
            label={t('requests.create.city') || 'City'}
            placeholder={t('requests.create.selectCity') || 'Select city'}
            options={cityOptions}
            value={city}
            onChange={setCity}
            required
          />

          {/* Budget */}
          <Text style={[styles.label, { color: colors.text }]}>{t('requests.create.budget') || 'Budget (€)'}</Text>
          <View style={styles.budgetRow}>
            <View style={{ flex: 1 }}>
              <Input placeholder="From" value={budgetFrom} onChangeText={setBudgetFrom} keyboardType="numeric" />
            </View>
            <Text style={[styles.budgetDash, { color: colors.textMuted }]}>—</Text>
            <View style={{ flex: 1 }}>
              <Input placeholder="To" value={budgetTo} onChangeText={setBudgetTo} keyboardType="numeric" />
            </View>
          </View>

          {/* Deadline */}
          <TouchableOpacity style={[styles.dateBtn, { borderColor: colors.border, backgroundColor: colors.surface }]} onPress={() => setShowDatePicker(true)}>
            <Ionicons name="calendar-outline" size={20} color={colors.textSecondary} />
            <Text style={[styles.dateBtnText, { color: colors.textSecondary }]}>
              {deadline ? deadline.toLocaleDateString() : (t('requests.create.selectDeadline') || 'Set deadline (optional)')}
            </Text>
            {deadline && (
              <TouchableOpacity onPress={() => setDeadline(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close-circle" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </TouchableOpacity>
          {showDatePicker && (
            <DateTimePicker
              value={deadline || new Date()}
              mode="date"
              minimumDate={new Date()}
              onChange={(_, date) => {
                setShowDatePicker(false);
                if (date) setDeadline(date);
              }}
            />
          )}

          {/* Urgent */}
          <View style={[styles.urgentRow, { backgroundColor: colors.borderLight }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.urgentLabel, { color: colors.text }]}>{t('requests.create.urgent') || 'Urgent request'}</Text>
              <Text style={[styles.urgentHint, { color: colors.textMuted }]}>{t('requests.create.urgentHint') || 'Marked with priority badge'}</Text>
            </View>
            <Switch value={isUrgent} onValueChange={setIsUrgent} trackColor={{ true: colors.primary }} />
          </View>

          {/* Images */}
          <Text style={[styles.label, { color: colors.text }]}>{t('requests.create.images') || 'Images (optional)'}</Text>
          <View style={styles.imageRow}>
            {images.map((uri, i) => (
              <View key={i} style={styles.imageThumb}>
                <Image source={{ uri }} style={styles.thumbImg} />
                <TouchableOpacity style={styles.removeImg} onPress={() => removeImage(i)}>
                  <Ionicons name="close-circle" size={20} color={colors.error} />
                </TouchableOpacity>
              </View>
            ))}
            {images.length < 5 && (
              <TouchableOpacity style={[styles.addImgBtn, { borderColor: colors.border }]} onPress={handleAddImages}>
                <Ionicons name="camera-outline" size={24} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <Button
            title={t('requests.edit.save') || 'Save Changes'}
            onPress={handleSave}
            loading={saving}
            fullWidth
            size="lg"
            style={{ marginTop: 16 }}
          />

          {/* Delete button */}
          <Button
            title={t('requests.edit.delete') || 'Delete Request'}
            onPress={handleDelete}
            loading={deleting}
            variant="danger"
            fullWidth
            style={{ marginTop: 12 }}
          />

          <View style={{ height: 32 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: 16 },
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyText: { fontSize: 16, marginTop: 12, textAlign: 'center' },
  errorBox: {
    flexDirection: 'row', alignItems: 'center',
    padding: 12, borderRadius: borderRadius.lg, marginBottom: 16,
  },
  errorText: { fontSize: 14, marginLeft: 8, flex: 1 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 6 },
  budgetRow: { flexDirection: 'row', alignItems: 'center' },
  budgetDash: { fontSize: 18, marginHorizontal: 8, marginBottom: 16 },
  dateBtn: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderRadius: borderRadius.lg,
    padding: 13, marginBottom: 16,
  },
  dateBtnText: { fontSize: 16, marginLeft: 8, flex: 1 },
  urgentRow: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: borderRadius.lg,
    padding: 14, marginBottom: 16,
  },
  urgentLabel: { fontSize: 15, fontWeight: '600' },
  urgentHint: { fontSize: 12, marginTop: 2 },
  imageRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  imageThumb: { width: 72, height: 72, borderRadius: borderRadius.md },
  thumbImg: { width: 72, height: 72, borderRadius: borderRadius.md },
  removeImg: { position: 'absolute', top: -6, right: -6 },
  addImgBtn: {
    width: 72, height: 72, borderRadius: borderRadius.md,
    borderWidth: 2, borderStyle: 'dashed',
    alignItems: 'center', justifyContent: 'center',
  },
});
