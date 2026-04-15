import React from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
} from 'react-native';
import { Stack, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from '@/lib/i18n';
import { borderRadius, shadows } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';

export default function DatenschutzScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: true, title: t('legal.datenschutz.title') || 'Data Protection', headerBackTitle: t('common.back') || 'Back', headerLeft: () => (<TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>) }} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header card */}
        <View style={[styles.headerCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <View style={styles.iconCircle}>
            <Ionicons name="lock-closed-outline" size={28} color={colors.primary} />
          </View>
          <Text style={[styles.pageTitle, { color: colors.text }]}>{t('legal.datenschutz.title') || 'Data Protection'}</Text>
          <Text style={[styles.lastUpdated, { color: colors.textMuted }]}>{t('legal.datenschutz.lastUpdated') || 'GDPR / DSGVO'}</Text>
        </View>

        {/* Intro */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.introText, { color: colors.textSecondary }]}>
            {t('legal.datenschutz.intro') || 'We protect your personal data and process it only for the purpose of the service.'}
          </Text>
        </View>

        {/* Section 1: Data Collection */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t('legal.datenschutz.section1Title') || '1. Data Collection'}
          </Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {t('legal.datenschutz.point1') || 'Minimal data collection for platform operation.'}
          </Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {'\n'}
            {t('legal.datenschutz.section1List') || 'Collected data includes registration and profile details required for service delivery.'}
          </Text>
        </View>

        {/* Section 2: No Sharing */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t('legal.datenschutz.section2Title') || '2. Data Sharing'}
          </Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {t('legal.datenschutz.point2') || 'No sharing with third parties without legal basis.'}
          </Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {'\n'}
            {t('legal.datenschutz.section2List') || 'Data is shared only when legally required, contractually necessary, or explicitly approved by you.'}
          </Text>
        </View>

        {/* Section 3: Your Rights */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t('legal.datenschutz.section3Title') || '3. Your Rights (GDPR Art. 15-21)'}
          </Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {t('legal.datenschutz.point3') || 'Data modification or deletion is possible in the profile.'}
          </Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {'\n'}
            {t('legal.datenschutz.section3List') || 'You can access, correct, export, limit processing, or delete your data in accordance with GDPR.'}
          </Text>
        </View>

        {/* Section 4: Data Storage */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t('legal.datenschutz.section4Title') || '4. Data Storage'}
          </Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {t('legal.datenschutz.section4Body') || 'Your data is stored on secure servers in the EU using industry-standard protection measures.'}
          </Text>
        </View>

        {/* Section 5: Contact */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t('legal.datenschutz.section5Title') || '5. Contact'}
          </Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {t('legal.datenschutz.section5Body') || 'For privacy-related questions, contact:'}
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
