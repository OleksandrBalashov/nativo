import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, KeyboardAvoidingView,
  Platform, Switch, Alert, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { Stack, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { borderRadius, shadows } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { GERMAN_CITIES } from '@/lib/constants';
import { getCategoryName, categoryIcons } from '@/lib/utils';
import { Textarea } from '@/components/ui/Textarea';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import type { Category } from '@/lib/types';

const TOTAL_STEPS = 4;

export default function QuickRequestScreen() {
  const { colors } = useTheme();
  const { t, language } = useTranslation();
  const { user } = useAuth();
  const [step, setStep] = useState(1);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Form state
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [description, setDescription] = useState('');
  const [city, setCity] = useState(user?.city || '');
  const [budgetFrom, setBudgetFrom] = useState('');
  const [budgetTo, setBudgetTo] = useState('');
  const [deadline, setDeadline] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [isUrgent, setIsUrgent] = useState(false);

  useEffect(() => {
    supabase.from('categories').select('*').eq('is_active', true).order('sort_order')
      .then(({ data }) => { if (data) setCategories(data); });
  }, []);

  const cityOptions = GERMAN_CITIES.map((c) => ({ label: c, value: c }));

  function canProceed(): boolean {
    switch (step) {
      case 1: return selectedCategoryId !== null;
      case 2: return description.trim().length >= 10;
      case 3: return !!city;
      case 4: return true;
      default: return false;
    }
  }

  function handleNext() {
    setError('');
    if (!canProceed()) {
      switch (step) {
        case 1:
          setError(t('quickRequest.errors.categoryRequired') || 'Please select a category');
          break;
        case 2:
          setError(t('quickRequest.errors.descriptionRequired') || 'Please describe what you need (at least 10 characters)');
          break;
        case 3:
          setError(t('quickRequest.errors.cityRequired') || 'Please select a city');
          break;
      }
      return;
    }
    if (step < TOTAL_STEPS) {
      setStep(step + 1);
    } else {
      handleSubmit();
    }
  }

  function handleBack() {
    setError('');
    if (step > 1) {
      setStep(step - 1);
    } else {
      router.back();
    }
  }

  async function handleSubmit() {
    if (!user) return;
    setError('');
    setLoading(true);

    try {
      const titleText = description.length > 80
        ? description.substring(0, 77) + '...'
        : description;

      const { error: insertError } = await supabase.from('requests').insert({
        user_id: user.id,
        category_id: selectedCategoryId!,
        title: titleText,
        description: description.trim(),
        city,
        budget_from: budgetFrom ? Number(budgetFrom) : undefined,
        budget_to: budgetTo ? Number(budgetTo) : undefined,
        deadline: deadline?.toISOString().split('T')[0],
        is_urgent: isUrgent,
      });

      if (insertError) throw insertError;

      Alert.alert(
        t('requests.create.success') || 'Success',
        t('requests.create.created') || 'Your request has been created',
        [{ text: 'OK', onPress: () => router.replace('/(tabs)/requests') }]
      );
    } catch (err: any) {
      setError(err.message || 'Failed to create request');
    } finally {
      setLoading(false);
    }
  }

  const selectedCategory = categories.find((c) => c.id === selectedCategoryId);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: true, title: t('quickRequest.title') || 'Quick Request', headerBackTitle: t('common.back') || 'Back' }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        {/* Step indicator */}
        <View style={[styles.stepBar, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}>
          {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map((s) => (
            <View key={s} style={styles.stepItemContainer}>
              <View style={[styles.stepDot, { backgroundColor: colors.borderLight }, s <= step && styles.stepDotActive]}>
                {s < step ? (
                  <Ionicons name="checkmark" size={14} color="#fff" />
                ) : (
                  <Text style={[styles.stepNum, { color: colors.textMuted }, s <= step && styles.stepNumActive]}>{s}</Text>
                )}
              </View>
              {s < TOTAL_STEPS && <View style={[styles.stepLine, { backgroundColor: colors.borderLight }, s < step && styles.stepLineActive]} />}
            </View>
          ))}
        </View>

        <ScrollView keyboardDismissMode="on-drag" contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {error ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={18} color={colors.error} />
              <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
            </View>
          ) : null}

          {/* Step 1: Select Category */}
          {step === 1 && (
            <View>
              <Text style={[styles.stepTitle, { color: colors.text }]}>{t('quickRequest.step1') || 'Select Category'}</Text>
              <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>{t('quickRequest.step1Subtitle') || 'What type of service do you need?'}</Text>
              <View style={styles.categoryGrid}>
                {categories.map((cat) => {
                  const isSelected = selectedCategoryId === cat.id;
                  const icon = categoryIcons[cat.slug] || '📌';
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      style={[styles.categoryItem, { backgroundColor: colors.surface, borderColor: colors.border }, isSelected && styles.categoryItemActive, isSelected && { borderColor: colors.primary, backgroundColor: colors.infoBg }]}
                      onPress={() => setSelectedCategoryId(cat.id)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.categoryIcon}>{icon}</Text>
                      <Text style={[styles.categoryLabel, { color: colors.text }, isSelected && styles.categoryLabelActive, isSelected && { color: colors.primary }]} numberOfLines={2}>
                        {getCategoryName(cat, language)}
                      </Text>
                      {isSelected && (
                        <View style={styles.checkBadge}>
                          <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* Step 2: Describe Issue */}
          {step === 2 && (
            <View>
              <Text style={[styles.stepTitle, { color: colors.text }]}>{t('quickRequest.step2') || 'Describe Your Need'}</Text>
              <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>{t('quickRequest.step2Subtitle') || 'Tell providers what you need help with'}</Text>
              {selectedCategory && (
                <View style={styles.selectedCatChip}>
                  <Text style={styles.selectedCatIcon}>{categoryIcons[selectedCategory.slug] || '📌'}</Text>
                  <Text style={[styles.selectedCatText, { color: colors.primary }]}>{getCategoryName(selectedCategory, language)}</Text>
                </View>
              )}
              <Textarea
                label={t('quickRequest.whatNeeded') || 'What do you need?'}
                placeholder={t('quickRequest.whatPlaceholder') || 'Describe your problem or what service you need...'}
                value={description}
                onChangeText={setDescription}
                maxLength={2000}
                required
              />
              <Text style={[styles.charCount, { color: colors.textMuted }]}>{description.length}/2000</Text>
            </View>
          )}

          {/* Step 3: Budget & Deadline */}
          {step === 3 && (
            <View>
              <Text style={[styles.stepTitle, { color: colors.text }]}>{t('quickRequest.step3') || 'Details'}</Text>
              <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>{t('quickRequest.step3Subtitle') || 'Set location, budget and timeline'}</Text>

              <Select
                label={t('requests.create.city') || 'City'}
                placeholder={t('requests.create.selectCity') || 'Select city'}
                options={cityOptions}
                value={city}
                onChange={setCity}
                required
              />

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

              {/* When? */}
              <Text style={[styles.label, { color: colors.text }]}>{t('quickRequest.when') || 'When do you need this?'}</Text>
              <View style={styles.whenRow}>
                <TouchableOpacity
                  style={[styles.whenBtn, { borderColor: colors.border, backgroundColor: colors.surface }, isUrgent && styles.whenBtnActiveUrgent]}
                  onPress={() => { setIsUrgent(true); setDeadline(null); }}
                >
                  <Text style={styles.whenEmoji}>🔥</Text>
                  <Text style={[styles.whenLabel, { color: colors.textSecondary }, isUrgent && styles.whenLabelActiveUrgent]}>
                    {t('quickRequest.urgentNow') || 'Urgent'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.whenBtn, { borderColor: colors.border, backgroundColor: colors.surface }, !isUrgent && !deadline && styles.whenBtnActive]}
                  onPress={() => { setIsUrgent(false); setDeadline(null); }}
                >
                  <Text style={styles.whenEmoji}>📅</Text>
                  <Text style={[styles.whenLabel, { color: colors.textSecondary }, !isUrgent && !deadline && styles.whenLabelActive]}>
                    {t('quickRequest.flexible') || 'Flexible'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.whenBtn, { borderColor: colors.border, backgroundColor: colors.surface }, deadline && !isUrgent && styles.whenBtnActive]}
                  onPress={() => { setIsUrgent(false); setShowDatePicker(true); }}
                >
                  <Ionicons name="calendar-outline" size={20} color={deadline && !isUrgent ? colors.primary : colors.textMuted} />
                  <Text style={[styles.whenLabel, { color: colors.textSecondary }, deadline && !isUrgent && styles.whenLabelActive]}>
                    {deadline ? deadline.toLocaleDateString() : (t('quickRequest.pickDate') || 'Pick date')}
                  </Text>
                </TouchableOpacity>
              </View>

              {showDatePicker && (
                <DateTimePicker
                  value={deadline || new Date()}
                  mode="date"
                  minimumDate={new Date()}
                  onChange={(_, date) => {
                    setShowDatePicker(false);
                    if (date) { setDeadline(date); setIsUrgent(false); }
                  }}
                />
              )}
            </View>
          )}

          {/* Step 4: Confirm & Submit */}
          {step === 4 && (
            <View>
              <Text style={[styles.stepTitle, { color: colors.text }]}>{t('quickRequest.step4') || 'Review & Submit'}</Text>
              <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>{t('quickRequest.step4Subtitle') || 'Check your request before sending'}</Text>

              <View style={[styles.reviewCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }, shadows.sm]}>
                <View style={styles.reviewRow}>
                  <Text style={[styles.reviewLabel, { color: colors.textMuted }]}>{t('requests.create.category') || 'Category'}</Text>
                  <View style={styles.reviewValueRow}>
                    {selectedCategory && <Text style={styles.reviewIcon}>{categoryIcons[selectedCategory.slug] || '📌'}</Text>}
                    <Text style={[styles.reviewValue, { color: colors.text }]}>{selectedCategory ? getCategoryName(selectedCategory, language) : '-'}</Text>
                  </View>
                </View>

                <View style={[styles.reviewDivider, { backgroundColor: colors.borderLight }]} />

                <View style={styles.reviewRow}>
                  <Text style={[styles.reviewLabel, { color: colors.textMuted }]}>{t('requests.description') || 'Description'}</Text>
                  <Text style={[styles.reviewDescription, { color: colors.textSecondary }]} numberOfLines={4}>{description}</Text>
                </View>

                <View style={[styles.reviewDivider, { backgroundColor: colors.borderLight }]} />

                <View style={styles.reviewRow}>
                  <Text style={[styles.reviewLabel, { color: colors.textMuted }]}>{t('requests.create.city') || 'City'}</Text>
                  <Text style={[styles.reviewValue, { color: colors.text }]}>{city}</Text>
                </View>

                {(budgetFrom || budgetTo) && (
                  <>
                    <View style={[styles.reviewDivider, { backgroundColor: colors.borderLight }]} />
                    <View style={styles.reviewRow}>
                      <Text style={[styles.reviewLabel, { color: colors.textMuted }]}>{t('requests.budget') || 'Budget'}</Text>
                      <Text style={[styles.reviewValue, { color: colors.text }]}>
                        {budgetFrom && budgetTo
                          ? `${budgetFrom}-${budgetTo}€`
                          : budgetFrom
                            ? `ab ${budgetFrom}€`
                            : `bis ${budgetTo}€`}
                      </Text>
                    </View>
                  </>
                )}

                <View style={[styles.reviewDivider, { backgroundColor: colors.borderLight }]} />

                <View style={styles.reviewRow}>
                  <Text style={[styles.reviewLabel, { color: colors.textMuted }]}>{t('quickRequest.when') || 'When'}</Text>
                  <Text style={[styles.reviewValue, { color: colors.text }]}>
                    {isUrgent
                      ? (t('quickRequest.urgentNow') || 'Urgent')
                      : deadline
                        ? deadline.toLocaleDateString()
                        : (t('quickRequest.flexible') || 'Flexible')}
                  </Text>
                </View>
              </View>
            </View>
          )}

          <View style={{ height: 32 }} />
        </ScrollView>

        {/* Bottom navigation buttons */}
        <View style={[styles.bottomBar, { backgroundColor: colors.surface, borderTopColor: colors.borderLight }]}>
          <Button
            title={step === 1 ? (t('common.cancel') || 'Cancel') : (t('common.back') || 'Back')}
            onPress={handleBack}
            variant="outline"
            style={{ flex: 1 }}
          />
          <View style={{ width: 12 }} />
          <Button
            title={step === TOTAL_STEPS
              ? (t('quickRequest.send') || 'Submit Request')
              : (t('common.next') || 'Next')}
            onPress={handleNext}
            loading={loading}
            disabled={!canProceed()}
            style={{ flex: 1 }}
            size="lg"
          />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 100 },
  stepBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 32, paddingVertical: 16,
    borderBottomWidth: 1,
  },
  stepItemContainer: { flexDirection: 'row', alignItems: 'center' },
  stepDot: {
    width: 32, height: 32, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
  },
  stepDotActive: { backgroundColor: '#4F46E5' },
  stepNum: { fontSize: 14, fontWeight: '700' },
  stepNumActive: { color: '#fff' },
  stepLine: { width: 24, height: 2, marginHorizontal: 4 },
  stepLineActive: { backgroundColor: '#4F46E5' },
  stepTitle: { fontSize: 22, fontWeight: '800', marginBottom: 4 },
  stepSubtitle: { fontSize: 14, marginBottom: 20 },
  errorBox: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(239,68,68,0.1)',
    padding: 12, borderRadius: borderRadius.lg, marginBottom: 16,
  },
  errorText: { fontSize: 14, marginLeft: 8, flex: 1 },
  // Category grid
  categoryGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 10,
  },
  categoryItem: {
    width: '30%', flexGrow: 1, minWidth: 100, maxWidth: '48%',
    borderRadius: borderRadius.lg,
    borderWidth: 1.5,
    padding: 14, alignItems: 'center',
  },
  categoryItemActive: {},
  categoryIcon: { fontSize: 28, marginBottom: 6 },
  categoryLabel: { fontSize: 13, fontWeight: '600', textAlign: 'center' },
  categoryLabelActive: {},
  checkBadge: { position: 'absolute', top: 4, right: 4 },
  // Selected category chip
  selectedCatChip: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(99,102,241,0.1)',
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: borderRadius.full,
    alignSelf: 'flex-start', marginBottom: 16,
  },
  selectedCatIcon: { fontSize: 16, marginRight: 6 },
  selectedCatText: { fontSize: 14, fontWeight: '600' },
  charCount: { fontSize: 12, textAlign: 'right', marginTop: -12, marginBottom: 16 },
  // Budget
  label: { fontSize: 14, fontWeight: '600', marginBottom: 6 },
  budgetRow: { flexDirection: 'row', alignItems: 'center' },
  budgetDash: { fontSize: 18, marginHorizontal: 8, marginBottom: 16 },
  // When
  whenRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  whenBtn: {
    flex: 1, alignItems: 'center', paddingVertical: 14,
    borderRadius: borderRadius.lg, borderWidth: 1.5,
  },
  whenBtnActive: { borderColor: '#4F46E5', backgroundColor: 'rgba(99,102,241,0.1)' },
  whenBtnActiveUrgent: { borderColor: '#f59e0b', backgroundColor: 'rgba(245,158,11,0.1)' },
  whenEmoji: { fontSize: 20, marginBottom: 4 },
  whenLabel: { fontSize: 12, fontWeight: '600' },
  whenLabelActive: { color: '#4F46E5' },
  whenLabelActiveUrgent: { color: '#f59e0b' },
  // Review card
  reviewCard: {
    borderRadius: borderRadius.lg,
    borderWidth: 1, padding: 16,
    ...shadows.sm,
  },
  reviewRow: { marginBottom: 4 },
  reviewDivider: { height: 1, marginVertical: 10 },
  reviewLabel: { fontSize: 12, marginBottom: 4 },
  reviewValueRow: { flexDirection: 'row', alignItems: 'center' },
  reviewIcon: { fontSize: 16, marginRight: 6 },
  reviewValue: { fontSize: 15, fontWeight: '600' },
  reviewDescription: { fontSize: 14, lineHeight: 20 },
  // Bottom bar
  bottomBar: {
    flexDirection: 'row', padding: 16,
    borderTopWidth: 1,
  },
});
