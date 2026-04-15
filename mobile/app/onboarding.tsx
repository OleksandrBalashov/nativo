import React, { useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  FlatList, Dimensions, TextInput, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth';
import { useTranslation, languageNames } from '@/lib/i18n';
import { borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { supabase } from '@/lib/supabase';
import { SUPPORTED_COUNTRIES, getCitiesForCountry } from '@/lib/constants';
import { Button } from '@/components/ui/Button';
import type { Language } from '@/lib/types';

const TOTAL_STEPS = 4;
const { width: SCREEN_WIDTH } = Dimensions.get('window');

const APP_LANGUAGES: Language[] = ['uk', 'ru', 'de', 'en', 'tr', 'pl', 'ar', 'ro'];

export default function OnboardingScreen() {
  const { colors } = useTheme();
  const { user, refreshProfile } = useAuth();
  const { t, language, setLanguage } = useTranslation();

  const [step, setStep] = useState(0);
  const [selectedLanguage, setSelectedLanguage] = useState<Language>(language);
  const [selectedCountry, setSelectedCountry] = useState('DE');
  const [selectedCity, setSelectedCity] = useState('');
  const [citySearchQuery, setCitySearchQuery] = useState('');
  const [saving, setSaving] = useState(false);

  function getCountryLabel(country: typeof SUPPORTED_COUNTRIES[number]): string {
    const key = `label_${language}` as keyof typeof country;
    return (country[key] as string) || country.label_en;
  }

  const sortedCountries = useMemo(() => {
    const key = `label_${language}` as keyof (typeof SUPPORTED_COUNTRIES)[number];
    return [...SUPPORTED_COUNTRIES].sort((a, b) => {
      const aLabel = (a[key] as string) || a.label_en;
      const bLabel = (b[key] as string) || b.label_en;
      return aLabel.localeCompare(bLabel, language, { sensitivity: 'base' });
    });
  }, [language]);

  const cityData = useMemo(() => {
    return [...getCitiesForCountry(selectedCountry)]
      .sort((a, b) => a.localeCompare(b, language, { sensitivity: 'base' }))
      .map((c) => ({ label: c, value: c }));
  }, [selectedCountry, language]);

  const filteredCityData = useMemo(() => {
    const query = citySearchQuery.trim().toLowerCase();
    if (!query) return cityData;
    return cityData.filter((item) => item.label.toLowerCase().includes(query));
  }, [cityData, citySearchQuery]);

  function handleNext() {
    if (step === 0) {
      setStep(1);
    } else if (step === 1) {
      setLanguage(selectedLanguage);
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    } else if (step === 3) {
      handleFinish();
    }
  }

  function handleBack() {
    if (step > 0) {
      setStep(step - 1);
    }
  }

  async function handleSkip() {
    if (user) {
      try {
        await supabase
          .from('users')
          .update({ onboarding_completed: true } as any)
          .eq('id', user.id);
        await refreshProfile();
      } catch {}
    }
    router.replace('/(tabs)');
  }

  async function handleFinish() {
    setSaving(true);
    try {
      if (user) {
        await supabase
          .from('users')
          .update({
            language: selectedLanguage,
            city: selectedCity || null,
            onboarding_completed: true,
          })
          .eq('id', user.id);
        await refreshProfile();
      }
      router.replace('/(tabs)');
    } catch {
      router.replace('/(tabs)');
    }
    setSaving(false);
  }

  function canAdvance(): boolean {
    if (step === 0) return true;
    if (step === 1) return !!selectedLanguage;
    if (step === 2) return !!selectedCountry;
    if (step === 3) return !!selectedCity;
    return false;
  }

  function renderDots() {
    return (
      <View style={styles.dotsContainer}>
        {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
          <View
            key={i}
            style={[styles.dot, { backgroundColor: colors.border }, i === step && styles.dotActive, i === step && { backgroundColor: colors.primary }]}
          />
        ))}
      </View>
    );
  }

  // Step 0: Welcome
  function renderWelcome() {
    return (
      <View style={styles.stepContainer}>
        <View style={styles.welcomeIconContainer}>
          <Text style={styles.welcomeEmoji}>{'✨'}</Text>
        </View>
        <Text style={[styles.welcomeTitle, { color: colors.primary }]}>Nativo</Text>
        <Text style={[styles.welcomeTagline, { color: colors.textSecondary }]}>
          {t('onboarding.welcome.tagline') || 'Find trusted local service providers in your community'}
        </Text>
        <View style={styles.featureList}>
          <View style={[styles.featureRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Ionicons name="search-outline" size={22} color={colors.primary} />
            <Text style={[styles.featureText, { color: colors.text }]}>
              {t('onboarding.welcome.feature1') || 'Search for services nearby'}
            </Text>
          </View>
          <View style={[styles.featureRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Ionicons name="chatbubbles-outline" size={22} color={colors.primary} />
            <Text style={[styles.featureText, { color: colors.text }]}>
              {t('onboarding.welcome.feature2') || 'Connect directly with providers'}
            </Text>
          </View>
          <View style={[styles.featureRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Ionicons name="star-outline" size={22} color={colors.primary} />
            <Text style={[styles.featureText, { color: colors.text }]}>
              {t('onboarding.welcome.feature3') || 'Read and leave reviews'}
            </Text>
          </View>
        </View>
      </View>
    );
  }

  // Step 1: Language
  function renderLanguage() {
    return (
      <View style={styles.stepContainer}>
        <Ionicons name="language-outline" size={48} color={colors.primary} />
        <Text style={[styles.stepTitle, { color: colors.text }]}>
          {t('onboarding.language.title') || 'Choose Your Language'}
        </Text>
        <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>
          {t('onboarding.language.subtitle') || 'Select your preferred language for the app'}
        </Text>
        <View style={styles.optionsList}>
          {APP_LANGUAGES.map((lang) => (
            <TouchableOpacity
              key={lang}
              style={[styles.optionCard, { backgroundColor: colors.surface, borderColor: colors.border }, selectedLanguage === lang && styles.optionCardActive, selectedLanguage === lang && { borderColor: colors.primary, backgroundColor: colors.infoBg }]}
              onPress={() => setSelectedLanguage(lang)}
              activeOpacity={0.7}
            >
              <Text style={[
                styles.optionLabel,
                { color: colors.text },
                selectedLanguage === lang && styles.optionLabelActive,
                selectedLanguage === lang && { color: colors.primary },
              ]}>
                {languageNames[lang]}
              </Text>
              {selectedLanguage === lang && (
                <Ionicons name="checkmark-circle" size={22} color={colors.primary} />
              )}
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  }

  // Step 2: Country
  function renderCountry() {
    return (
      <View style={styles.stepContainerFull}>
        <View style={styles.stepHeader}>
          <Ionicons name="globe-outline" size={48} color={colors.primary} />
          <Text style={[styles.stepTitle, { color: colors.text }]}>
            {t('onboarding.country.title') || 'Select Your Country'}
          </Text>
          <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>
            {t('onboarding.country.subtitle') || 'Where are you currently located?'}
          </Text>
        </View>
        <FlatList
          data={sortedCountries}
          keyExtractor={(item) => item.code}
          style={styles.flatList}
          contentContainerStyle={styles.flatListContent}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.listItem, { backgroundColor: colors.surface, borderColor: colors.borderLight }, selectedCountry === item.code && styles.listItemActive, selectedCountry === item.code && { borderColor: colors.primary, backgroundColor: colors.infoBg }]}
              onPress={() => {
                setSelectedCountry(item.code);
                setSelectedCity('');
                setCitySearchQuery('');
              }}
              activeOpacity={0.7}
            >
              <Text style={[
                styles.listItemText,
                { color: colors.text },
                selectedCountry === item.code && styles.listItemTextActive,
                selectedCountry === item.code && { color: colors.primary },
              ]}>
                {getCountryLabel(item)}
              </Text>
              {selectedCountry === item.code && (
                <Ionicons name="checkmark" size={20} color={colors.primary} />
              )}
            </TouchableOpacity>
          )}
        />
      </View>
    );
  }

  // Step 3: City
  function renderCity() {
    return (
      <View style={styles.stepContainerFull}>
        <View style={styles.stepHeader}>
          <Ionicons name="location-outline" size={48} color={colors.primary} />
          <Text style={[styles.stepTitle, { color: colors.text }]}>
            {t('onboarding.city.title') || 'Select Your City'}
          </Text>
          <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>
            {t('onboarding.city.subtitle') || 'Choose the city closest to you'}
          </Text>
        </View>
        <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            value={citySearchQuery}
            onChangeText={setCitySearchQuery}
            placeholder={t('onboarding.city.searchPlaceholder') || t('common.search') || 'Search city...'}
            placeholderTextColor={colors.textMuted}
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="while-editing"
          />
        </View>
        <FlatList
          data={filteredCityData}
          keyExtractor={(item) => item.value}
          style={styles.flatList}
          contentContainerStyle={styles.flatListContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListEmptyComponent={
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              {t('common.noResults') || 'No cities found'}
            </Text>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.listItem, { backgroundColor: colors.surface, borderColor: colors.borderLight }, selectedCity === item.value && styles.listItemActive, selectedCity === item.value && { borderColor: colors.primary, backgroundColor: colors.infoBg }]}
              onPress={() => setSelectedCity(item.value)}
              activeOpacity={0.7}
            >
              <Text style={[
                styles.listItemText,
                { color: colors.text },
                selectedCity === item.value && styles.listItemTextActive,
                selectedCity === item.value && { color: colors.primary },
              ]}>
                {item.label}
              </Text>
              {selectedCity === item.value && (
                <Ionicons name="checkmark" size={20} color={colors.primary} />
              )}
            </TouchableOpacity>
          )}
        />
      </View>
    );
  }

  function renderStepContent() {
    switch (step) {
      case 0: return renderWelcome();
      case 1: return renderLanguage();
      case 2: return renderCountry();
      case 3: return renderCity();
      default: return null;
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      {/* Skip button */}
      <View style={styles.topBar}>
        <View style={styles.topBarSpacer} />
        <TouchableOpacity onPress={handleSkip} style={styles.skipBtn}>
          <Text style={[styles.skipText, { color: colors.textSecondary }]}>{t('onboarding.skip') || 'Skip'}</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Content */}
        <View style={styles.content}>
          {renderStepContent()}
        </View>

        {/* Bottom: dots + nav buttons */}
        <View style={[styles.bottomBar, { borderTopColor: colors.borderLight, backgroundColor: colors.background }]}>
          {renderDots()}
          <View style={styles.navButtons}>
            {step > 0 ? (
              <Button
                title={t('common.back') || 'Back'}
                onPress={handleBack}
                variant="outline"
                style={styles.navBtn}
              />
            ) : (
              <View style={styles.navBtn} />
            )}
            <Button
              title={
                step === TOTAL_STEPS - 1
                  ? (t('onboarding.finish') || 'Get Started')
                  : (t('onboarding.next') || 'Next')
              }
              onPress={handleNext}
              loading={saving}
              disabled={!canAdvance()}
              style={styles.navBtn}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 8,
  },
  topBarSpacer: { width: 48 },
  skipBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  skipText: {
    fontSize: 15, fontWeight: '600',
  },
  content: { flex: 1 },
  stepContainer: {
    flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32,
  },
  stepContainerFull: {
    flex: 1, paddingTop: 16,
  },
  stepHeader: {
    alignItems: 'center', paddingHorizontal: 32, marginBottom: 16,
  },
  stepTitle: {
    fontSize: 24, fontWeight: '800', marginTop: 12, textAlign: 'center',
  },
  stepSubtitle: {
    fontSize: 15, marginTop: 6, textAlign: 'center', lineHeight: 22,
  },
  // Welcome step
  welcomeIconContainer: {
    width: 96, height: 96, borderRadius: 48,
    backgroundColor: 'rgba(99,102,241,0.1)', alignItems: 'center', justifyContent: 'center',
    marginBottom: 16,
  },
  welcomeEmoji: { fontSize: 48 },
  welcomeTitle: {
    fontSize: 32, fontWeight: '800', marginBottom: 8,
  },
  welcomeTagline: {
    fontSize: 16, textAlign: 'center', lineHeight: 24,
    marginBottom: 32, paddingHorizontal: 16,
  },
  featureList: { width: '100%' },
  featureRow: {
    flexDirection: 'row', alignItems: 'center', marginBottom: 16,
    paddingVertical: 14, paddingHorizontal: 16,
    borderRadius: borderRadius.lg, borderWidth: 1,
  },
  featureText: {
    fontSize: 15, marginLeft: 12, flex: 1,
  },
  // Language step
  optionsList: { width: '100%', marginTop: 24 },
  optionCard: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 16, paddingHorizontal: 16,
    borderRadius: borderRadius.lg, borderWidth: 1.5,
    marginBottom: 12,
  },
  optionCardActive: {},
  optionLabel: {
    fontSize: 16, flex: 1, fontWeight: '500',
  },
  optionLabelActive: {},
  // Country / City lists
  flatList: { flex: 1 },
  flatListContent: { paddingHorizontal: 24, paddingBottom: 16 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 24,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    marginLeft: 8,
    paddingVertical: 0,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 24,
  },
  listItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 14, paddingHorizontal: 16,
    borderRadius: borderRadius.lg,
    borderWidth: 1, marginBottom: 8,
  },
  listItemActive: {},
  listItemText: {
    fontSize: 16, flex: 1,
  },
  listItemTextActive: { fontWeight: '600' },
  // Bottom bar
  bottomBar: {
    paddingHorizontal: 24, paddingBottom: 16, paddingTop: 8,
    borderTopWidth: 1,
  },
  dotsContainer: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    marginBottom: 16,
  },
  dot: {
    width: 8, height: 8, borderRadius: 4,
    marginHorizontal: 4,
  },
  dotActive: {
    width: 24, borderRadius: 4,
  },
  navButtons: {
    flexDirection: 'row', justifyContent: 'space-between',
  },
  navBtn: {
    flex: 1, marginHorizontal: 6,
  },
});
