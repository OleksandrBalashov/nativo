import React from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
} from 'react-native';
import { Stack, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from '@/lib/i18n';
import { borderRadius, shadows } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';

export default function PrivacyScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: true, title: t('legal.privacy.title') || 'Privacy Policy', headerBackTitle: t('common.back') || 'Back', headerLeft: () => (<TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>) }} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header card */}
        <View style={[styles.headerCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <View style={styles.iconCircle}>
            <Ionicons name="shield-checkmark-outline" size={28} color={colors.primary} />
          </View>
          <Text style={[styles.pageTitle, { color: colors.text }]}>{t('legal.privacy.title') || 'Privacy Policy'}</Text>
          <Text style={[styles.lastUpdated, { color: colors.textMuted }]}>{t('legal.privacy.lastUpdated') || 'Last updated: February 2026'}</Text>
        </View>

        {/* Intro */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.introText, { color: colors.textSecondary }]}>
            {t('legal.privacy.intro') || 'We take your privacy seriously. This policy explains how Nativo collects, uses, and protects your personal data in accordance with the General Data Protection Regulation (GDPR).'}
          </Text>
        </View>

        {/* Section 1 */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('legal.privacy.section1Title') || '1. Data We Collect'}</Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {t('legal.privacy.point1') || 'We collect information you provide when registering an account, creating requests, or contacting providers. This includes your name, email address, phone number, city, and profile photo.'}
          </Text>
        </View>

        {/* Section 2 */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('legal.privacy.section2Title') || '2. How We Use Your Data'}</Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {t('legal.privacy.point2') || 'Your data is used to provide and improve our services, connect you with service providers, send notifications about your requests, and ensure platform safety. We do not sell your personal data to third parties.'}
          </Text>
        </View>

        {/* Section 3 */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('legal.privacy.section3Title') || '3. Your Rights'}</Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {t('legal.privacy.point3') || 'Under the GDPR, you have the right to access, correct, or delete your personal data at any time. You can also request data portability or object to processing. Contact us at privacy@nativo.de for any data-related requests.'}
          </Text>
        </View>

        {/* Section 4 */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('legal.privacy.section4Title') || '4. Data Storage & Security'}</Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {t('legal.privacy.point4') || 'Your data is securely stored on servers within the European Union. We use industry-standard encryption and security measures to protect your information. Data is retained only as long as necessary for the purposes outlined in this policy.'}
          </Text>
        </View>

        {/* Section 5 */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('legal.privacy.section5Title') || '5. Cookies & Analytics'}</Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {t('legal.privacy.point5') || 'We use essential cookies for authentication and session management. Analytics data is collected anonymously to improve our services. You can manage cookie preferences in your device settings.'}
          </Text>
        </View>

        {/* Section 6 */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('legal.privacy.section6Title') || '6. Contact'}</Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {t('legal.privacy.point6') || 'If you have questions about this privacy policy or your personal data, please contact us at:'}
          </Text>
          <View style={styles.contactRow}>
            <Ionicons name="mail-outline" size={18} color={colors.primary} />
            <Text style={[styles.contactText, { color: colors.primary }]}>privacy@nativo.de</Text>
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
