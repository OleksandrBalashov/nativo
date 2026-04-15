import React from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
} from 'react-native';
import { Stack, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from '@/lib/i18n';
import { borderRadius, shadows } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';

export default function TermsScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: true, title: t('terms.title') || 'Terms of Service', headerBackTitle: t('common.back') || 'Back', headerLeft: () => (<TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>) }} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header card */}
        <View style={[styles.headerCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <View style={styles.iconCircle}>
            <Ionicons name="document-text-outline" size={28} color={colors.primary} />
          </View>
          <Text style={[styles.pageTitle, { color: colors.text }]}>{t('terms.title') || 'Terms of Service'}</Text>
          <Text style={[styles.lastUpdated, { color: colors.textMuted }]}>{t('terms.lastUpdated') || 'Last updated: February 2026'}</Text>
        </View>

        {/* Intro */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.introText, { color: colors.textSecondary }]}>
            {t('terms.intro') || 'By using the Nativo platform, you agree to the following terms and conditions. Please read them carefully before using our services.'}
          </Text>
        </View>

        {/* Section 1 */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('terms.section1Title') || '1. General Terms'}</Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {t('terms.rule1') || 'Nativo is a platform that connects people seeking services with service providers. We act as an intermediary and are not a party to the agreements between users and providers. All users must be at least 18 years old and provide accurate information during registration.'}
          </Text>
        </View>

        {/* Section 2 */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('terms.section2Title') || '2. User Obligations'}</Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {t('terms.rule2') || 'Users must provide truthful and accurate information in their profiles, requests, and communications. Any form of fraud, harassment, or abuse will result in immediate account suspension. Users are responsible for the accuracy of their listings and the quality of services provided.'}
          </Text>
        </View>

        {/* Section 3 */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('terms.section3Title') || '3. Payments & Fees'}</Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {t('terms.rule3') || 'Payment terms are agreed upon directly between users and providers. Nativo may charge a platform fee for premium features and promoted listings. All prices are displayed in the local currency. Disputes regarding payments should be resolved between the parties involved.'}
          </Text>
        </View>

        {/* Section 4 */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('terms.section4Title') || '4. Intellectual Property'}</Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {t('terms.rule4') || 'All content on the Nativo platform, including logos, design, and code, is owned by Nativo and protected by copyright law. Users retain ownership of content they create (reviews, request descriptions, etc.) but grant Nativo a non-exclusive license to display this content on the platform.'}
          </Text>
        </View>

        {/* Section 5 */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('terms.section5Title') || '5. Limitation of Liability'}</Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {t('terms.rule5') || 'Nativo is not responsible for the quality of services provided by individual providers. We strive to maintain a safe platform through verification and reviews, but cannot guarantee every interaction. Use the platform at your own discretion.'}
          </Text>
        </View>

        {/* Section 6 */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('terms.section6Title') || '6. Account Termination'}</Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {t('terms.rule6') || 'You may delete your account at any time through the app settings. Nativo reserves the right to suspend or terminate accounts that violate these terms. Upon termination, your personal data will be handled according to our Privacy Policy.'}
          </Text>
        </View>

        {/* Section 7 */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('terms.section7Title') || '7. Changes to Terms'}</Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {t('terms.rule7') || 'We may update these terms from time to time. Continued use of the platform after changes constitutes acceptance of the new terms. We will notify users of significant changes via email or in-app notification.'}
          </Text>
        </View>

        {/* Contact */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('terms.contactTitle') || 'Contact'}</Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {t('terms.contactText') || 'For questions regarding these terms, contact us at:'}
          </Text>
          <View style={styles.contactRow}>
            <Ionicons name="mail-outline" size={18} color={colors.primary} />
            <Text style={[styles.contactText, { color: colors.primary }]}>legal@nativo.de</Text>
          </View>
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: 16 },
  headerCard: {
    borderRadius: borderRadius.lg,
    padding: 20, alignItems: 'center', marginBottom: 16,
    borderWidth: 1,
    ...shadows.sm,
  },
  iconCircle: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: 'rgba(99,102,241,0.1)', alignItems: 'center', justifyContent: 'center',
    marginBottom: 12,
  },
  pageTitle: { fontSize: 22, fontWeight: '800', marginBottom: 4 },
  lastUpdated: { fontSize: 13 },
  card: {
    borderRadius: borderRadius.lg,
    padding: 16, marginBottom: 12,
    borderWidth: 1,
  },
  introText: { fontSize: 15, lineHeight: 22 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 8 },
  bodyText: { fontSize: 14, lineHeight: 22 },
  contactRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  contactText: { fontSize: 14, fontWeight: '600', marginLeft: 8 },
});
