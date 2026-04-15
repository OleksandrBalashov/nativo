import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, KeyboardAvoidingView,
  Platform, Alert, Switch, TouchableOpacity,
} from 'react-native';
import { Stack, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { GERMAN_CITIES, SERVICE_LANGUAGES } from '@/lib/constants';
import { getCategoryName } from '@/lib/utils';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import type { Category } from '@/lib/types';

const TOTAL_STEPS = 4;

export default function BecomeProviderScreen() {
  const { colors } = useTheme();
  const { user, refreshProfile } = useAuth();
  const { t, language } = useTranslation();
  const [step, setStep] = useState(1);
  const [categories, setCategories] = useState<Category[]>([]);

  // Step 1 fields
  const [categoryId, setCategoryId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState(user?.city || '');
  const [languagesSpoken, setLanguagesSpoken] = useState<string[]>(['uk']);

  // Step 2 fields
  const [priceFrom, setPriceFrom] = useState('');
  const [priceTo, setPriceTo] = useState('');
  const [priceUnit, setPriceUnit] = useState('hour');
  const [hasGewerbe, setHasGewerbe] = useState(false);
  const [canInvoice, setCanInvoice] = useState(false);
  const [hasTransport, setHasTransport] = useState(false);

  // Step 3 (Portfolio) fields
  const [portfolioUrls, setPortfolioUrls] = useState<string[]>([]);
  const [portfolioInput, setPortfolioInput] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.from('categories').select('*').eq('is_active', true).order('sort_order')
      .then(({ data }) => { if (data) setCategories(data); });
  }, []);

  const categoryOptions = categories.map((c) => ({
    label: getCategoryName(c, language),
    value: String(c.id),
  }));
  const cityOptions = GERMAN_CITIES.map((c) => ({ label: c, value: c }));
  const unitOptions = [
    { label: t('providers.priceUnit.hour') || 'Per hour', value: 'hour' },
    { label: t('providers.priceUnit.project') || 'Per project', value: 'project' },
    { label: t('providers.priceUnit.sqm') || 'Per m²', value: 'sqm' },
    { label: t('providers.priceUnit.piece') || 'Per piece', value: 'piece' },
  ];

  function toggleLanguage(code: string) {
    setLanguagesSpoken((prev) =>
      prev.includes(code) ? prev.filter((l) => l !== code) : [...prev, code]
    );
  }

  function addPortfolioUrl() {
    const url = portfolioInput.trim();
    if (url && !portfolioUrls.includes(url)) {
      setPortfolioUrls([...portfolioUrls, url]);
      setPortfolioInput('');
    }
  }

  function removePortfolioUrl(index: number) {
    setPortfolioUrls(portfolioUrls.filter((_, i) => i !== index));
  }

  function validateStep1(): boolean {
    if (!categoryId || !title.trim() || !city) {
      setError(t('providers.create.fillRequired') || 'Please fill in all required fields');
      return false;
    }
    return true;
  }

  function goNext() {
    setError('');
    if (step === 1 && !validateStep1()) return;
    if (step < TOTAL_STEPS) setStep(step + 1);
  }

  async function handleSubmit() {
    if (!user) return;
    setError('');
    setLoading(true);
    try {
      const { error: insertError } = await supabase.from('providers').insert({
        user_id: user.id,
        category_id: Number(categoryId),
        title: title.trim(),
        description: description.trim() || null,
        city,
        price_from: priceFrom ? Number(priceFrom) : null,
        price_to: priceTo ? Number(priceTo) : null,
        price_unit: priceUnit,
        has_gewerbe: hasGewerbe,
        can_invoice: canInvoice,
        has_transport: hasTransport,
        languages_spoken: languagesSpoken.length > 0 ? languagesSpoken : null,
        portfolio_urls: portfolioUrls.length > 0 ? portfolioUrls : null,
      });

      if (insertError) throw insertError;

      await supabase.from('users').update({ is_provider: true }).eq('id', user.id);
      await refreshProfile();

      Alert.alert(
        t('providers.create.success') || 'Success!',
        t('providers.create.created') || 'Your provider profile has been created',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: t('providers.become') || 'Become a Provider' }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView keyboardDismissMode="on-drag" contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

          {/* Step indicator */}
          <View style={styles.stepRow}>
            {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map((s) => (
              <React.Fragment key={s}>
                <View style={[
                  styles.stepDot,
                  { backgroundColor: colors.borderLight },
                  s <= step && { backgroundColor: colors.primary },
                  s === step && { shadowColor: colors.primary, shadowOpacity: 0.4, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4 },
                ]}>
                  <Text style={[styles.stepNum, { color: colors.textMuted }, s <= step && { color: '#fff' }]}>{s}</Text>
                </View>
                {s < TOTAL_STEPS && (
                  <View style={[styles.stepLine, { backgroundColor: s < step ? colors.primary : colors.borderLight }]} />
                )}
              </React.Fragment>
            ))}
          </View>

          {error ? (
            <View style={[styles.errorBox, { backgroundColor: colors.errorBg }]}>
              <Ionicons name="alert-circle" size={16} color={colors.error} />
              <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
            </View>
          ) : null}

          {/* Step 1 — Basic Info */}
          {step === 1 && (
            <>
              <Text style={[styles.stepTitle, { color: colors.text }]}>
                {t('becomeProvider.step1') || 'Basic Information'}
              </Text>
              <Select
                label={t('providers.category') || 'Category'}
                options={categoryOptions}
                value={categoryId}
                onChange={setCategoryId}
                required
              />
              <Input
                label={t('providers.titleLabel') || 'Service Title'}
                placeholder={t('providers.titlePlaceholder') || 'e.g. Professional plumber'}
                value={title}
                onChangeText={setTitle}
                required
              />
              <Textarea
                label={t('providers.descriptionLabel') || 'Description'}
                placeholder={t('providers.descriptionPlaceholder') || 'Describe your services...'}
                value={description}
                onChangeText={setDescription}
                maxLength={1000}
              />
              <Select
                label={t('providers.city') || 'City'}
                options={cityOptions}
                value={city}
                onChange={setCity}
                required
              />

              {/* Languages */}
              <Text style={[styles.fieldLabel, { color: colors.text }]}>
                {t('becomeProvider.languagesLabel') || 'Languages you speak'}
              </Text>
              <Text style={[styles.hint, { color: colors.textMuted }]}>
                {t('becomeProvider.languagesHint') || 'Select all languages you can serve clients in'}
              </Text>
              <View style={styles.langGrid}>
                {SERVICE_LANGUAGES.map((lang) => {
                  const isSelected = languagesSpoken.includes(lang.code);
                  const label = (lang as any)[`label_${language}`] || lang.label_en;
                  return (
                    <TouchableOpacity
                      key={lang.code}
                      style={[
                        styles.langChip,
                        { borderColor: colors.border, backgroundColor: colors.surface },
                        isSelected && { borderColor: colors.primary, backgroundColor: colors.infoBg },
                      ]}
                      onPress={() => toggleLanguage(lang.code)}
                      activeOpacity={0.7}
                    >
                      <Text style={[
                        styles.langChipText,
                        { color: colors.textSecondary },
                        isSelected && { color: colors.primary, fontWeight: '600' },
                      ]}>
                        {label}
                      </Text>
                      {isSelected && <Ionicons name="checkmark" size={14} color={colors.primary} style={{ marginLeft: 4 }} />}
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Button title={t('common.next') || 'Next'} onPress={goNext} fullWidth size="lg" />
            </>
          )}

          {/* Step 2 — Pricing */}
          {step === 2 && (
            <>
              <Text style={[styles.stepTitle, { color: colors.text }]}>
                {t('becomeProvider.step2') || 'Pricing & Features'}
              </Text>
              <Text style={[styles.fieldLabel, { color: colors.text }]}>{t('providers.price') || 'Price range (€)'}</Text>
              <View style={styles.priceRow}>
                <View style={{ flex: 1 }}>
                  <Input placeholder={t('providerEdit.priceFrom') || 'From (€)'} value={priceFrom} onChangeText={setPriceFrom} keyboardType="numeric" />
                </View>
                <Text style={[styles.dash, { color: colors.textMuted }]}>—</Text>
                <View style={{ flex: 1 }}>
                  <Input placeholder={t('providerEdit.priceTo') || 'To (€)'} value={priceTo} onChangeText={setPriceTo} keyboardType="numeric" />
                </View>
              </View>
              <Select label={t('providerEdit.priceUnit') || 'Price unit'} options={unitOptions} value={priceUnit} onChange={setPriceUnit} />

              <View style={[styles.switchRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>{t('becomeProvider.hasGewerbe') || 'Gewerbeanmeldung'}</Text>
                <Switch value={hasGewerbe} onValueChange={setHasGewerbe} trackColor={{ true: colors.primary }} />
              </View>
              <View style={[styles.switchRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>{t('becomeProvider.canInvoice') || 'Can issue invoices'}</Text>
                <Switch value={canInvoice} onValueChange={setCanInvoice} trackColor={{ true: colors.primary }} />
              </View>
              <View style={[styles.switchRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>{t('becomeProvider.hasTransport') || 'Own transport'}</Text>
                <Switch value={hasTransport} onValueChange={setHasTransport} trackColor={{ true: colors.primary }} />
              </View>

              <View style={styles.btnRow}>
                <Button title={t('common.back') || 'Back'} onPress={() => setStep(1)} variant="outline" style={{ flex: 1 }} />
                <Button title={t('common.next') || 'Next'} onPress={goNext} style={{ flex: 1, marginLeft: 12 }} />
              </View>
            </>
          )}

          {/* Step 3 — Portfolio */}
          {step === 3 && (
            <>
              <Text style={[styles.stepTitle, { color: colors.text }]}>
                {t('becomeProvider.step3') || 'Portfolio'}
              </Text>
              <Text style={[styles.hint, { color: colors.textMuted }]}>
                {t('becomeProvider.portfolioLabel') || 'Add links to your work examples (optional)'}
              </Text>

              <View style={styles.tagInputRow}>
                <View style={{ flex: 1 }}>
                  <Input
                    placeholder={t('providerEdit.portfolioPlaceholder') || 'https://example.com/my-work'}
                    value={portfolioInput}
                    onChangeText={setPortfolioInput}
                    onSubmitEditing={addPortfolioUrl}
                    keyboardType="url"
                    autoCapitalize="none"
                  />
                </View>
                <TouchableOpacity style={[styles.addBtn, { backgroundColor: colors.infoBg }]} onPress={addPortfolioUrl}>
                  <Ionicons name="add" size={22} color={colors.primary} />
                </TouchableOpacity>
              </View>

              {portfolioUrls.length > 0 && (
                <View style={styles.urlList}>
                  {portfolioUrls.map((url, i) => (
                    <View key={i} style={[styles.urlItem, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                      <Ionicons name="link-outline" size={16} color={colors.textMuted} />
                      <Text style={[styles.urlText, { color: colors.textSecondary }]} numberOfLines={1}>{url}</Text>
                      <TouchableOpacity onPress={() => removePortfolioUrl(i)}>
                        <Ionicons name="close-circle" size={20} color={colors.error} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.btnRow}>
                <Button title={t('common.back') || 'Back'} onPress={() => setStep(2)} variant="outline" style={{ flex: 1 }} />
                <Button title={t('common.next') || 'Next'} onPress={goNext} style={{ flex: 1, marginLeft: 12 }} />
              </View>
            </>
          )}

          {/* Step 4 — Review & Submit */}
          {step === 4 && (
            <>
              <Text style={[styles.stepTitle, { color: colors.text }]}>
                {t('becomeProvider.step4') || 'Review & Submit'}
              </Text>
              <View style={[styles.reviewCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <ReviewRow label={t('providers.category') || 'Category'} value={categoryOptions.find(c => c.value === categoryId)?.label || ''} colors={colors} />
                <ReviewRow label={t('providers.titleLabel') || 'Title'} value={title} colors={colors} />
                <ReviewRow label={t('providers.city') || 'City'} value={city} colors={colors} />
                {languagesSpoken.length > 0 && (
                  <ReviewRow
                    label={t('becomeProvider.languagesLabel') || 'Languages'}
                    value={languagesSpoken.map(code => {
                      const lang = SERVICE_LANGUAGES.find(l => l.code === code);
                      return lang ? ((lang as any)[`label_${language}`] || lang.label_en) : code;
                    }).join(', ')}
                    colors={colors}
                  />
                )}
                {(priceFrom || priceTo) && (
                  <ReviewRow label={t('providers.price') || 'Price'} value={`${priceFrom || 0}–${priceTo || '?'}€/${priceUnit}`} colors={colors} />
                )}
                <ReviewRow label="Gewerbe" value={hasGewerbe ? (t('common.yes') || 'Yes') : (t('common.no') || 'No')} colors={colors} />
                {portfolioUrls.length > 0 && (
                  <ReviewRow label={t('providerEdit.portfolio') || 'Portfolio'} value={`${portfolioUrls.length} link(s)`} colors={colors} />
                )}
              </View>

              <View style={styles.btnRow}>
                <Button title={t('common.back') || 'Back'} onPress={() => setStep(3)} variant="outline" style={{ flex: 1 }} />
                <Button
                  title={t('providers.create.submit') || 'Create Profile'}
                  onPress={handleSubmit}
                  loading={loading}
                  style={{ flex: 1, marginLeft: 12 }}
                  size="lg"
                />
              </View>
            </>
          )}

          <View style={{ height: 32 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function ReviewRow({ label, value, colors }: { label: string; value: string; colors: any }) {
  return (
    <View style={reviewStyles.row}>
      <Text style={[reviewStyles.label, { color: colors.textSecondary }]}>{label}:</Text>
      <Text style={[reviewStyles.value, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

const reviewStyles = StyleSheet.create({
  row: { flexDirection: 'row', marginBottom: 8, alignItems: 'flex-start' },
  label: { fontSize: 14, width: 110, flexShrink: 0 },
  value: { fontSize: 14, fontWeight: '600', flex: 1 },
});

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: 16 },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  stepDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLine: { flex: 1, height: 2, marginHorizontal: 4, maxWidth: 40 },
  stepNum: { fontSize: 15, fontWeight: '700' },
  stepTitle: { fontSize: 20, fontWeight: '800', marginBottom: 16 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: borderRadius.lg,
    marginBottom: 16,
    gap: 8,
  },
  errorText: { fontSize: 14, flex: 1 },
  fieldLabel: { fontSize: 14, fontWeight: '600', marginBottom: 6, marginTop: 4 },
  hint: { fontSize: 13, marginBottom: 12 },
  priceRow: { flexDirection: 'row', alignItems: 'center' },
  dash: { fontSize: 18, marginHorizontal: 8, marginBottom: 16 },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
  },
  switchLabel: { fontSize: 15, fontWeight: '500' },
  btnRow: { flexDirection: 'row', marginTop: 16 },
  langGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  langChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: borderRadius.xl,
    borderWidth: 1.5,
  },
  langChipText: { fontSize: 14 },
  tagInputRow: { flexDirection: 'row', alignItems: 'flex-start' },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  urlList: { marginBottom: 16 },
  urlItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: borderRadius.lg,
    padding: 12,
    marginBottom: 6,
    borderWidth: 1,
  },
  urlText: { fontSize: 14, flex: 1 },
  reviewCard: {
    borderRadius: borderRadius.lg,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
  },
});
