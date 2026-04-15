import React, { useState, useEffect, useRef, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  View, Text, StyleSheet, ScrollView, KeyboardAvoidingView,
  Platform, Switch, Alert, Image, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Stack, router } from 'expo-router';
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
import type { Category } from '@/lib/types';

const DRAFT_KEY = 'nativo_request_draft';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nativo.de';

export default function CreateRequestScreen() {
  const { colors } = useTheme();
  const { t, language } = useTranslation();
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [city, setCity] = useState(user?.city || '');
  const [budgetFrom, setBudgetFrom] = useState('');
  const [budgetTo, setBudgetTo] = useState('');
  const [deadline, setDeadline] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [isUrgent, setIsUrgent] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showTemplates, setShowTemplates] = useState(false);
  const [aiCategorySuggestion, setAiCategorySuggestion] = useState<{ category_id: number; names: Record<string, string>; confidence: number } | null>(null);
  const [aiCategoryLoading, setAiCategoryLoading] = useState(false);
  const [priceSuggestion, setPriceSuggestion] = useState<{ avg_price_from: number | null; avg_price_to: number | null; sample_size: number } | null>(null);
  const [priceLoading, setPriceLoading] = useState(false);
  const [photoAnalyzing, setPhotoAnalyzing] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const categoryDetectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    supabase.from('categories').select('*').eq('is_active', true).order('sort_order')
      .then(({ data }) => { if (data) setCategories(data); });
  }, []);

  // Load draft on mount
  useEffect(() => {
    AsyncStorage.getItem(DRAFT_KEY).then((raw) => {
      if (!raw) return;
      try {
        const draft = JSON.parse(raw);
        if (draft.title) setTitle(draft.title);
        if (draft.description) setDescription(draft.description);
        if (draft.categoryId) setCategoryId(draft.categoryId);
        if (draft.city) setCity(draft.city);
        if (draft.budgetFrom) setBudgetFrom(draft.budgetFrom);
        if (draft.budgetTo) setBudgetTo(draft.budgetTo);
        if (draft.isUrgent) setIsUrgent(draft.isUrgent);
      } catch {}
    });
  }, []);

  // Auto-save draft
  useEffect(() => {
    if (!title && !description && !categoryId) return;
    const timer = setTimeout(() => {
      AsyncStorage.setItem(DRAFT_KEY, JSON.stringify({
        title, description, categoryId, city, budgetFrom, budgetTo, isUrgent,
      }));
    }, 1000);
    return () => clearTimeout(timer);
  }, [title, description, categoryId, city, budgetFrom, budgetTo, isUrgent]);

  // AI Category Detection - debounced
  const detectCategory = useCallback(async (text: string) => {
    if (text.length < 10 || categoryId) return;
    setAiCategoryLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${API_URL}/api/ai/detect-category`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({ text }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.category_id && data.confidence >= 0.5) {
          setAiCategorySuggestion({ category_id: data.category_id, names: data.names, confidence: data.confidence });
        }
      }
    } catch {}
    setAiCategoryLoading(false);
  }, [categoryId]);

  function handleDescriptionChange(text: string) {
    setDescription(text);
    if (categoryDetectTimer.current) clearTimeout(categoryDetectTimer.current);
    categoryDetectTimer.current = setTimeout(() => detectCategory(text), 800);
  }

  // Photo-to-Request AI
  function handlePhotoRequest() {
    Alert.alert(
      t('photoRequest.chooseSource') || 'Choose Photo Source',
      '',
      [
        {
          text: t('photoRequest.takePhoto') || 'Take Photo',
          onPress: () => launchPhotoRequest('camera'),
        },
        {
          text: t('photoRequest.chooseFromGallery') || 'Choose from Gallery',
          onPress: () => launchPhotoRequest('gallery'),
        },
        {
          text: t('common.cancel') || 'Cancel',
          style: 'cancel',
        },
      ]
    );
  }

  async function launchPhotoRequest(source: 'camera' | 'gallery') {
    try {
      let result;
      if (source === 'camera') {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') return;
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 0.6,
          base64: true,
          exif: false,
        });
      } else {
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.6,
          base64: true,
          exif: false,
        });
      }

      if (result.canceled || !result.assets?.[0]) return;

      const asset = result.assets[0];
      setPhotoPreview(asset.uri);
      setPhotoAnalyzing(true);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Not authenticated');

      // Send base64 data URL directly to API (no Storage upload needed)
      const mimeType = asset.mimeType || 'image/jpeg';
      const dataUrl = `data:${mimeType};base64,${asset.base64}`;

      const res = await fetch(`${API_URL}/api/ai/photo-to-request`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ image_url: dataUrl, language }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'AI analysis failed');
      }

      const data = await res.json();
      if (data.suggestion) {
        const s = data.suggestion;
        if (s.title) setTitle(s.title);
        if (s.description) setDescription(s.description);
        if (s.category_id) setCategoryId(String(s.category_id));
        if (s.is_urgent) setIsUrgent(true);
        if (s.estimated_price_from) setBudgetFrom(String(s.estimated_price_from));
        if (s.estimated_price_to) setBudgetTo(String(s.estimated_price_to));
      }
    } catch (err: any) {
      Alert.alert(
        t('common.error') || 'Error',
        err.message || t('photoRequest.error') || 'Failed to analyze photo'
      );
    } finally {
      setPhotoAnalyzing(false);
      setPhotoPreview(null);
    }
  }

  // AI Price Suggestion
  useEffect(() => {
    if (!categoryId || !city) { setPriceSuggestion(null); return; }
    let cancelled = false;
    async function fetchPrice() {
      setPriceLoading(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch(`${API_URL}/api/ai/suggest-price?category_id=${categoryId}&city=${encodeURIComponent(city)}`, {
          headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {},
        });
        if (res.ok && !cancelled) {
          const data = await res.json();
          if (data.avg_price_from !== null && data.sample_size >= 3) {
            setPriceSuggestion(data);
          } else {
            setPriceSuggestion(null);
          }
        }
      } catch {}
      if (!cancelled) setPriceLoading(false);
    }
    fetchPrice();
    return () => { cancelled = true; };
  }, [categoryId, city]);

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

  async function handleSubmit() {
    setError('');
    if (!title.trim() || !description.trim() || !categoryId || !city) {
      setError(t('requests.create.fillRequired') || 'Please fill in all required fields');
      return;
    }
    if (!user) return;

    setLoading(true);
    try {
      let imageUrls: string[] = [];
      if (images.length > 0) {
        const results = await uploadImages(images, 'requests', user.id);
        imageUrls = results.filter((r) => r.url).map((r) => r.url);
      }

      const { error: insertError } = await supabase.from('requests').insert({
        user_id: user.id,
        category_id: Number(categoryId),
        title: title.trim(),
        description: description.trim(),
        city,
        budget_from: budgetFrom ? Number(budgetFrom) : undefined,
        budget_to: budgetTo ? Number(budgetTo) : undefined,
        deadline: deadline?.toISOString().split('T')[0],
        is_urgent: isUrgent,
        images: imageUrls.length > 0 ? imageUrls : undefined,
      });

      if (insertError) throw insertError;

      await AsyncStorage.removeItem(DRAFT_KEY);

      Alert.alert(
        t('requests.create.success') || 'Success',
        t('requests.create.created') || 'Your request has been created',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (err: any) {
      setError(err.message || 'Failed to create request');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: true, title: t('requests.create.title') || 'New Request', headerBackTitle: t('common.back') || 'Back', headerLeft: () => (<TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>) }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView keyboardDismissMode="on-drag" contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {error ? (
            <View style={[styles.errorBox, { backgroundColor: colors.errorBg }]}>
              <Ionicons name="alert-circle" size={18} color={colors.error} />
              <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
            </View>
          ) : null}

          {/* Templates toggle */}
          <TouchableOpacity style={[styles.templateToggle, { backgroundColor: colors.infoBg }]} onPress={() => setShowTemplates(!showTemplates)}>
            <Text style={[styles.templateToggleText, { color: colors.primary }]}>{t('requests.templates.toggleButton') || '📋 Choose from templates'}</Text>
            <Ionicons name={showTemplates ? 'chevron-up' : 'chevron-down'} size={16} color={colors.primary} />
          </TouchableOpacity>

          {showTemplates && (
            <View style={[styles.templateList, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              {[
                { key: 'apartmentCleaning', cat: 'cleaning' },
                { key: 'furnitureAssembly', cat: 'repair' },
                { key: 'movingHelp', cat: 'moving' },
                { key: 'translation', cat: 'translation' },
                { key: 'anmeldung', cat: 'documents' },
                { key: 'electrician', cat: 'electrical' },
                { key: 'plumber', cat: 'plumbing' },
                { key: 'childcare', cat: 'children' },
              ].map((tmpl) => (
                <TouchableOpacity
                  key={tmpl.key}
                  style={[styles.templateItem, { borderBottomColor: colors.borderLight }]}
                  onPress={() => {
                    const tmplTitle = t(`requests.templates.${tmpl.key}.title`) || tmpl.key;
                    const tmplDesc = t(`requests.templates.${tmpl.key}.description`) || '';
                    setTitle(tmplTitle);
                    setDescription(tmplDesc);
                    // Try to find matching category
                    const matchCat = categories.find((c) => c.slug === tmpl.cat);
                    if (matchCat) setCategoryId(String(matchCat.id));
                    setShowTemplates(false);
                  }}
                >
                  <Text style={[styles.templateTitle, { color: colors.text }]}>{t(`requests.templates.${tmpl.key}.title`) || tmpl.key}</Text>
                  <Text style={[styles.templateDesc, { color: colors.textMuted }]} numberOfLines={1}>
                    {t(`requests.templates.${tmpl.key}.description`) || ''}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Photo-to-Request AI */}
          {!photoAnalyzing && (
            <TouchableOpacity style={[styles.photoBtn, { borderColor: colors.primary + '30', backgroundColor: colors.primary + '08' }]} onPress={handlePhotoRequest}>
              <View style={[styles.photoBtnIcon, { backgroundColor: colors.primary + '15' }]}>
                <Ionicons name="camera" size={22} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.photoBtnTitle, { color: colors.text }]}>{t('photoRequest.title') || '📸 Photo Request'}</Text>
                <Text style={[styles.photoBtnHint, { color: colors.textMuted }]}>{t('photoRequest.hint') || 'Take a photo and AI will create a request'}</Text>
              </View>
              <Ionicons name="sparkles" size={18} color="#eab308" />
            </TouchableOpacity>
          )}
          {photoAnalyzing && (
            <View style={[styles.photoAnalyzing, { backgroundColor: colors.primary + '08', borderColor: colors.primary + '20' }]}>
              {photoPreview && (
                <Image source={{ uri: photoPreview }} style={styles.photoPreview} />
              )}
              <View style={styles.photoAnalyzingContent}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={[styles.photoAnalyzingText, { color: colors.text }]}>{t('photoRequest.analyzing') || 'Analyzing photo...'}</Text>
              </View>
            </View>
          )}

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
            onChangeText={handleDescriptionChange}
            maxLength={2000}
            required
          />

          {/* AI Category Suggestion */}
          {aiCategoryLoading && (
            <View style={styles.aiHint}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={[styles.aiHintText, { color: colors.textMuted }]}>{t('requests.create.detectingCategory') || 'Detecting category...'}</Text>
            </View>
          )}
          {aiCategorySuggestion && !categoryId && (
            <TouchableOpacity
              style={[styles.aiSuggestion, { backgroundColor: colors.infoBg }]}
              onPress={() => {
                setCategoryId(String(aiCategorySuggestion.category_id));
                setAiCategorySuggestion(null);
              }}
            >
              <Ionicons name="sparkles" size={16} color={colors.primary} />
              <Text style={[styles.aiSuggestionText, { color: colors.primary }]}>
                {(t('requests.create.suggestedCategory') || 'Suggested: {category}').replace(
                  '{category}',
                  aiCategorySuggestion.names[language] || aiCategorySuggestion.names.uk || ''
                )}
              </Text>
              <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
            </TouchableOpacity>
          )}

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
          {/* AI Price Suggestion */}
          {priceLoading && (
            <View style={styles.aiHint}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={[styles.aiHintText, { color: colors.textMuted }]}>{t('requests.create.loadingPrices') || 'Loading price data...'}</Text>
            </View>
          )}
          {priceSuggestion && !budgetFrom && !budgetTo && (
            <TouchableOpacity
              style={[styles.aiSuggestion, { backgroundColor: colors.infoBg }]}
              onPress={() => {
                if (priceSuggestion.avg_price_from) setBudgetFrom(String(Math.round(priceSuggestion.avg_price_from)));
                if (priceSuggestion.avg_price_to) setBudgetTo(String(Math.round(priceSuggestion.avg_price_to)));
                setPriceSuggestion(null);
              }}
            >
              <Ionicons name="sparkles" size={16} color={colors.primary} />
              <Text style={[styles.aiSuggestionText, { color: colors.primary }]}>
                {(t('requests.create.suggestedPrice') || 'Average price: €{from} — €{to}')
                  .replace('{from}', String(Math.round(priceSuggestion.avg_price_from || 0)))
                  .replace('{to}', String(Math.round(priceSuggestion.avg_price_to || 0)))}
              </Text>
              <Text style={[styles.aiSampleText, { color: colors.textMuted }]}>
                ({priceSuggestion.sample_size} {t('requests.create.providers') || 'providers'})
              </Text>
            </TouchableOpacity>
          )}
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
            title={t('requests.create.submit') || 'Create Request'}
            onPress={handleSubmit}
            loading={loading}
            fullWidth
            size="lg"
            style={{ marginTop: 16 }}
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
  dateBtnText: { fontSize: 16, marginLeft: 8 },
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
  templateToggle: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    padding: 12, borderRadius: borderRadius.lg,
    marginBottom: 16, gap: 6,
  },
  templateToggleText: { fontSize: 14, fontWeight: '600' },
  templateList: {
    borderRadius: borderRadius.lg,
    borderWidth: 1, marginBottom: 16, overflow: 'hidden',
  },
  templateItem: {
    padding: 14, borderBottomWidth: 1,
  },
  templateTitle: { fontSize: 15, fontWeight: '600', marginBottom: 2 },
  templateDesc: { fontSize: 13 },
  aiHint: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginBottom: 8,
  },
  aiHintText: { fontSize: 13 },
  aiSuggestion: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderRadius: borderRadius.lg,
    padding: 10, marginBottom: 10,
  },
  aiSuggestionText: { fontSize: 13, fontWeight: '600', flex: 1 },
  aiSampleText: { fontSize: 11 },
  photoBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 2, borderStyle: 'dashed',
    borderRadius: borderRadius.xl, padding: 14, marginBottom: 16,
  },
  photoBtnIcon: {
    width: 44, height: 44, borderRadius: borderRadius.lg,
    alignItems: 'center', justifyContent: 'center',
  },
  photoBtnTitle: { fontSize: 14, fontWeight: '700' },
  photoBtnHint: { fontSize: 12, marginTop: 2 },
  photoAnalyzing: {
    borderRadius: borderRadius.xl, overflow: 'hidden',
    borderWidth: 1,
    marginBottom: 16,
  },
  photoPreview: { width: '100%', height: 120, resizeMode: 'cover' },
  photoAnalyzingContent: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, padding: 14,
  },
  photoAnalyzingText: { fontSize: 14, fontWeight: '600' },
});
