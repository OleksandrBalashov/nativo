import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, KeyboardAvoidingView,
  Platform, Alert, Switch, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { Stack, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { SUPPORTED_COUNTRIES, getCitiesForCountry, SERVICE_LANGUAGES } from '@/lib/constants';
import { getCategoryName } from '@/lib/utils';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import type { Category } from '@/lib/types';

export default function EditProviderScreen() {
  const { colors } = useTheme();
  const { user, refreshProfile } = useAuth();
  const { t, language } = useTranslation();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [providerId, setProviderId] = useState<string | null>(null);

  // Form fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [country, setCountry] = useState('DE');
  const [city, setCity] = useState('');
  const [priceFrom, setPriceFrom] = useState('');
  const [priceTo, setPriceTo] = useState('');
  const [priceUnit, setPriceUnit] = useState('hour');
  const [languagesSpoken, setLanguagesSpoken] = useState<string[]>(['uk', 'ru']);
  const [serviceAreas, setServiceAreas] = useState<string[]>([]);
  const [serviceAreaInput, setServiceAreaInput] = useState('');
  const [hasGewerbe, setHasGewerbe] = useState(false);
  const [hasTransport, setHasTransport] = useState(false);
  const [canInvoice, setCanInvoice] = useState(false);
  const [portfolioUrls, setPortfolioUrls] = useState<string[]>([]);
  const [portfolioInput, setPortfolioInput] = useState('');
  const [aboutMe, setAboutMe] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState('');
  const [nativeLanguages, setNativeLanguages] = useState<string[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      if (!user) return;

      // Load categories
      const { data: cats } = await supabase
        .from('categories')
        .select('*')
        .eq('is_active', true)
        .order('sort_order');
      if (cats) setCategories(cats);

      // Load provider profile
      const { data: provider } = await supabase
        .from('providers')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (!provider) {
        Alert.alert(
          t('providerEdit.noProfile') || 'No Profile',
          t('providerEdit.createFirst') || 'Please create a provider profile first',
          [{ text: 'OK', onPress: () => router.back() }]
        );
        return;
      }

      setProviderId(provider.id);
      setTitle(provider.title || '');
      setDescription(provider.description || '');
      setCategoryId(provider.category_id?.toString() || '');
      setCountry(provider.country || 'DE');
      setCity(provider.city || '');
      setPriceFrom(provider.price_from?.toString() || '');
      setPriceTo(provider.price_to?.toString() || '');
      setPriceUnit(provider.price_unit || 'hour');
      setLanguagesSpoken(provider.languages_spoken || ['uk', 'ru']);
      setServiceAreas(provider.service_areas || []);
      setHasGewerbe(provider.has_gewerbe || false);
      setHasTransport(provider.has_transport || false);
      setCanInvoice(provider.can_invoice || false);
      setPortfolioUrls(provider.portfolio_urls || []);
      setAboutMe(provider.about_me || '');
      setSkills(provider.skills || []);
      setNativeLanguages(provider.native_languages || []);
    } catch (err) {
      console.error('Error loading provider data:', err);
    } finally {
      setLoading(false);
    }
  }

  function toggleLanguage(code: string) {
    setLanguagesSpoken((prev) =>
      prev.includes(code)
        ? prev.filter((l) => l !== code)
        : [...prev, code]
    );
  }

  function addServiceArea() {
    const area = serviceAreaInput.trim();
    if (area && !serviceAreas.includes(area)) {
      setServiceAreas([...serviceAreas, area]);
      setServiceAreaInput('');
    }
  }

  function removeServiceArea(index: number) {
    setServiceAreas(serviceAreas.filter((_, i) => i !== index));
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

  function addSkill() {
    const skill = skillInput.trim();
    if (skill && !skills.includes(skill)) {
      setSkills([...skills, skill]);
      setSkillInput('');
    }
  }

  function removeSkill(index: number) {
    setSkills(skills.filter((_, i) => i !== index));
  }

  function toggleNativeLanguage(code: string) {
    setNativeLanguages((prev) =>
      prev.includes(code)
        ? prev.filter((l) => l !== code)
        : [...prev, code]
    );
  }

  async function handleSave() {
    if (!user || !providerId) return;
    setError('');

    // Validation
    if (!title.trim()) {
      setError(t('providerEdit.titleRequired') || 'Title is required');
      return;
    }
    if (!categoryId) {
      setError(t('providerEdit.categoryRequired') || 'Category is required');
      return;
    }
    if (!city) {
      setError(t('providerEdit.cityRequired') || 'City is required');
      return;
    }

    const priceFromNum = priceFrom ? Number(priceFrom) : null;
    const priceToNum = priceTo ? Number(priceTo) : null;

    if (priceFromNum !== null && priceToNum !== null && priceToNum < priceFromNum) {
      setError(t('providerEdit.priceError') || 'Max price must be greater than min price');
      return;
    }

    setSaving(true);
    try {
      const { error: updateError } = await supabase
        .from('providers')
        .update({
          title: title.trim(),
          description: description.trim() || null,
          category_id: Number(categoryId),
          country,
          city,
          price_from: priceFromNum,
          price_to: priceToNum,
          price_unit: priceUnit,
          languages_spoken: languagesSpoken,
          service_areas: serviceAreas.length > 0 ? serviceAreas : null,
          has_gewerbe: hasGewerbe,
          has_transport: hasTransport,
          can_invoice: canInvoice,
          portfolio_urls: portfolioUrls.length > 0 ? portfolioUrls : null,
          about_me: aboutMe.trim() || null,
          skills: skills.length > 0 ? skills : null,
          native_languages: nativeLanguages.length > 0 ? nativeLanguages : null,
        })
        .eq('id', providerId);

      if (updateError) throw updateError;

      await refreshProfile();

      Alert.alert(
        t('providerEdit.saved') || 'Saved',
        t('providerEdit.profileUpdated') || 'Your provider profile has been updated',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (err: any) {
      setError(err.message || t('providerEdit.saveError') || 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  const categoryOptions = categories.map((c) => ({
    label: getCategoryName(c, language),
    value: String(c.id),
  }));

  const countryOptions = useMemo(() => {
    return SUPPORTED_COUNTRIES
      .map((c) => ({
        label: (c as any)[`label_${language}`] || c.label_en,
        value: c.code,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, language, { sensitivity: 'base' }));
  }, [language]);

  const cityOptions = useMemo(() => {
    return [...getCitiesForCountry(country)]
      .sort((a, b) => a.localeCompare(b, language, { sensitivity: 'base' }))
      .map((c) => ({ label: c, value: c }));
  }, [country, language]);

  const unitOptions = [
    { label: t('providers.priceUnit.hour') || 'Per hour', value: 'hour' },
    { label: t('providers.priceUnit.project') || 'Per project', value: 'project' },
    { label: t('providers.priceUnit.sqm') || 'Per m\u00B2', value: 'sqm' },
    { label: t('providers.priceUnit.piece') || 'Per piece', value: 'piece' },
  ];

  if (loading) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ headerShown: true, title: t('providerEdit.title') || 'Edit Provider Profile', headerBackTitle: t('common.back') || 'Back', headerLeft: () => (<TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>) }} />
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: true, title: t('providerEdit.title') || 'Edit Provider Profile', headerBackTitle: t('common.back') || 'Back', headerLeft: () => (<TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>) }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView keyboardDismissMode="on-drag" contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {error ? (
            <View style={[styles.errorBox, { backgroundColor: colors.errorBg }]}>
              <Ionicons name="alert-circle" size={18} color={colors.error} />
              <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
            </View>
          ) : null}

          {/* Basic Information */}
          <Text style={[styles.sectionTitle, { color: colors.text, borderTopColor: colors.borderLight }]}>{t('providerEdit.basicInfo') || 'Basic Information'}</Text>

          <Input
            label={t('providerEdit.titleLabel') || 'Service Title'}
            placeholder={t('providerEdit.titlePlaceholder') || 'e.g. Professional plumber'}
            value={title}
            onChangeText={setTitle}
            required
          />

          <Textarea
            label={t('providerEdit.descriptionLabel') || 'Description'}
            placeholder={t('providerEdit.descriptionPlaceholder') || 'Describe your services...'}
            value={description}
            onChangeText={setDescription}
            maxLength={1000}
          />

          <Textarea
            label={t('providerEdit.aboutMeLabel') || 'About Me'}
            placeholder={t('providerEdit.aboutMePlaceholder') || 'Tell clients about yourself, experience, and your approach...'}
            value={aboutMe}
            onChangeText={setAboutMe}
            maxLength={2000}
          />

          <Select
            label={t('providerEdit.category') || 'Category'}
            placeholder={t('providerEdit.selectCategory') || 'Select category'}
            options={categoryOptions}
            value={categoryId}
            onChange={setCategoryId}
            required
          />

          {/* Location */}
          <Text style={[styles.sectionTitle, { color: colors.text, borderTopColor: colors.borderLight }]}>{t('providerEdit.location') || 'Location'}</Text>

          <Select
            label={t('providerEdit.country') || 'Country'}
            options={countryOptions}
            value={country}
            onChange={(val) => { setCountry(val); setCity(''); }}
            searchable
          />

          <Select
            label={t('providerEdit.city') || 'City'}
            placeholder={t('providerEdit.selectCity') || 'Select city'}
            options={cityOptions}
            value={city}
            onChange={setCity}
            required
            searchable
          />

          {/* Service Areas */}
          <Text style={[styles.label, { color: colors.text }]}>{t('providerEdit.serviceAreas') || 'Service Areas'}</Text>
          <View style={styles.tagInputRow}>
            <View style={{ flex: 1 }}>
              <Input
                placeholder={t('providerEdit.serviceAreaPlaceholder') || 'Add area, e.g. Berlin-Mitte'}
                value={serviceAreaInput}
                onChangeText={setServiceAreaInput}
                onSubmitEditing={addServiceArea}
              />
            </View>
            <TouchableOpacity style={[styles.addBtn, { backgroundColor: colors.infoBg }]} onPress={addServiceArea}>
              <Ionicons name="add" size={22} color={colors.primary} />
            </TouchableOpacity>
          </View>
          {serviceAreas.length > 0 && (
            <View style={styles.tagList}>
              {serviceAreas.map((area, i) => (
                <View key={i} style={[styles.tag, { backgroundColor: colors.infoBg }]}>
                  <Text style={[styles.tagText, { color: colors.primary }]}>{area}</Text>
                  <TouchableOpacity onPress={() => removeServiceArea(i)}>
                    <Ionicons name="close-circle" size={18} color={colors.primary} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          {/* Pricing */}
          <Text style={[styles.sectionTitle, { color: colors.text, borderTopColor: colors.borderLight }]}>{t('providerEdit.prices') || 'Pricing'}</Text>

          <Text style={[styles.label, { color: colors.text }]}>{t('providers.price') || 'Price range'}</Text>
          <View style={styles.priceRow}>
            <View style={{ flex: 1 }}>
              <Input
                placeholder={t('providerEdit.priceFrom') || 'From'}
                value={priceFrom}
                onChangeText={setPriceFrom}
                keyboardType="numeric"
              />
            </View>
            <Text style={[styles.dash, { color: colors.textMuted }]}>{'\u2014'}</Text>
            <View style={{ flex: 1 }}>
              <Input
                placeholder={t('providerEdit.priceTo') || 'To'}
                value={priceTo}
                onChangeText={setPriceTo}
                keyboardType="numeric"
              />
            </View>
          </View>

          <Select
            label={t('providerEdit.priceUnit') || 'Price unit'}
            options={unitOptions}
            value={priceUnit}
            onChange={setPriceUnit}
          />

          {/* Languages */}
          <Text style={[styles.sectionTitle, { color: colors.text, borderTopColor: colors.borderLight }]}>{t('providerEdit.languages') || 'Languages Spoken'}</Text>
          <Text style={[styles.hint, { color: colors.textMuted }]}>{t('providerEdit.languagesHint') || 'Select all languages you can serve clients in'}</Text>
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
                  <Text style={[styles.langChipText, { color: colors.textSecondary }, isSelected && { color: colors.primary, fontWeight: '600' }]}>
                    {label}
                  </Text>
                  {isSelected && (
                    <Ionicons name="checkmark" size={16} color={colors.primary} style={{ marginLeft: 4 }} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Native Languages */}
          <Text style={[styles.sectionTitle, { color: colors.text, borderTopColor: colors.borderLight }]}>{t('providerEdit.nativeLanguagesLabel') || 'Native Languages'}</Text>
          <Text style={[styles.hint, { color: colors.textMuted }]}>{t('providerEdit.nativeLanguagesHint') || 'Languages you speak natively'}</Text>
          <View style={styles.langGrid}>
            {SERVICE_LANGUAGES.map((lang) => {
              const isSelected = nativeLanguages.includes(lang.code);
              const label = (lang as any)[`label_${language}`] || lang.label_en;
              return (
                <TouchableOpacity
                  key={lang.code}
                  style={[
                    styles.langChip,
                    { borderColor: colors.border, backgroundColor: colors.surface },
                    isSelected && { borderColor: colors.success || '#22c55e', backgroundColor: colors.successBg || '#dcfce7' },
                  ]}
                  onPress={() => toggleNativeLanguage(lang.code)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.langChipText, { color: colors.textSecondary }, isSelected && { color: colors.success || '#16a34a', fontWeight: '600' }]}>
                    {label}
                  </Text>
                  {isSelected && (
                    <Ionicons name="checkmark" size={16} color={colors.success || '#16a34a'} style={{ marginLeft: 4 }} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Additional Info */}
          <Text style={[styles.sectionTitle, { color: colors.text, borderTopColor: colors.borderLight }]}>{t('providerEdit.additionalInfo') || 'Additional Info'}</Text>

          <View style={[styles.switchRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>{t('providerEdit.hasGewerbe') || 'Gewerbeanmeldung'}</Text>
            <Switch value={hasGewerbe} onValueChange={setHasGewerbe} trackColor={{ true: colors.primary }} />
          </View>
          <View style={[styles.switchRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>{t('providerEdit.hasTransport') || 'Own transport'}</Text>
            <Switch value={hasTransport} onValueChange={setHasTransport} trackColor={{ true: colors.primary }} />
          </View>
          <View style={[styles.switchRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>{t('providerEdit.canInvoice') || 'Can issue invoices'}</Text>
            <Switch value={canInvoice} onValueChange={setCanInvoice} trackColor={{ true: colors.primary }} />
          </View>

          {/* Portfolio URLs */}
          <Text style={[styles.sectionTitle, { color: colors.text, borderTopColor: colors.borderLight }]}>{t('providerEdit.portfolio') || 'Portfolio URLs'}</Text>
          <Text style={[styles.hint, { color: colors.textMuted }]}>{t('providerEdit.portfolioHint') || 'Add links to your work examples'}</Text>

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

          {/* Skills */}
          <Text style={[styles.sectionTitle, { color: colors.text, borderTopColor: colors.borderLight }]}>{t('providerEdit.skillsLabel') || 'Skills & Specializations'}</Text>
          <Text style={[styles.hint, { color: colors.textMuted }]}>{t('providerEdit.skillsHint') || 'Keywords that help clients find you'}</Text>
          <View style={styles.tagInputRow}>
            <View style={{ flex: 1 }}>
              <Input
                placeholder={t('providerEdit.skillsPlaceholder') || 'e.g. tile work, painting, drywall'}
                value={skillInput}
                onChangeText={setSkillInput}
                onSubmitEditing={addSkill}
              />
            </View>
            <TouchableOpacity style={[styles.addBtn, { backgroundColor: colors.infoBg }]} onPress={addSkill}>
              <Ionicons name="add" size={22} color={colors.primary} />
            </TouchableOpacity>
          </View>
          {skills.length > 0 && (
            <View style={styles.tagList}>
              {skills.map((skill, i) => (
                <View key={i} style={[styles.tag, { backgroundColor: colors.infoBg }]}>
                  <Text style={[styles.tagText, { color: colors.primary }]}>{skill}</Text>
                  <TouchableOpacity onPress={() => removeSkill(i)}>
                    <Ionicons name="close-circle" size={18} color={colors.primary} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.btnRow}>
            <Button
              title={t('common.cancel') || 'Cancel'}
              onPress={() => router.back()}
              variant="outline"
              style={{ flex: 1 }}
            />
            <Button
              title={t('providerEdit.saveProfile') || 'Save Profile'}
              onPress={handleSave}
              loading={saving}
              style={{ flex: 1, marginLeft: 12 }}
              size="lg"
            />
          </View>

          <View style={{ height: 32 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16 },
  errorBox: {
    flexDirection: 'row', alignItems: 'center',
    padding: 12, borderRadius: borderRadius.lg, marginBottom: 16,
  },
  errorText: { fontSize: 14, marginLeft: 8, flex: 1 },
  sectionTitle: {
    fontSize: 18, fontWeight: '700', marginTop: 20, marginBottom: 12,
    borderTopWidth: 1, paddingTop: 20,
  },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 6 },
  hint: { fontSize: 13, marginBottom: 12 },
  priceRow: { flexDirection: 'row', alignItems: 'center' },
  dash: { fontSize: 18, marginHorizontal: 8, marginBottom: 16 },
  switchRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    borderRadius: borderRadius.lg, padding: 14, marginBottom: 8,
    borderWidth: 1,
  },
  switchLabel: { fontSize: 15, fontWeight: '500' },
  langGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  langChip: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: borderRadius.xl, borderWidth: 1.5,
  },
  langChipSelected: {},
  langChipText: { fontSize: 14 },
  langChipTextSelected: {},
  tagInputRow: { flexDirection: 'row', alignItems: 'flex-start' },
  addBtn: {
    width: 44, height: 44, borderRadius: borderRadius.lg,
    alignItems: 'center', justifyContent: 'center',
    marginLeft: 8, marginTop: 0,
  },
  tagList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  tag: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: borderRadius.xl,
  },
  tagText: { fontSize: 14, fontWeight: '500' },
  urlList: { marginBottom: 16 },
  urlItem: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: borderRadius.lg,
    padding: 12, marginBottom: 6,
    borderWidth: 1,
  },
  urlText: { fontSize: 14, flex: 1 },
  btnRow: { flexDirection: 'row', marginTop: 24 },
});
