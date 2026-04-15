import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking,
} from 'react-native';
import { Stack, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from '@/lib/i18n';
import { borderRadius, shadows } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

type FaqItem = {
  questionKey: string;
  answerKey: string;
  questionFallback: string;
  answerFallback: string;
};

const FAQ_ITEMS: FaqItem[] = [
  {
    questionKey: 'help.faq.q1',
    answerKey: 'help.faq.a1',
    questionFallback: 'How do I create a request?',
    answerFallback: 'Go to the Requests tab and tap the "+" button. Fill in the details about the service you need, select a category, set your budget range, and submit. Providers in your area will see your request and can respond with offers.',
  },
  {
    questionKey: 'help.faq.q2',
    answerKey: 'help.faq.a2',
    questionFallback: 'How do I find a service provider?',
    answerFallback: 'Use the Providers tab to browse service providers by category. You can filter by city, view ratings and reviews, and contact providers directly through the messaging system.',
  },
  {
    questionKey: 'help.faq.q3',
    answerKey: 'help.faq.a3',
    questionFallback: 'How does the messaging system work?',
    answerFallback: 'Once a provider responds to your request, you can communicate through the in-app messaging system. All conversations are saved and accessible from the Messages tab.',
  },
  {
    questionKey: 'help.faq.q4',
    answerKey: 'help.faq.a4',
    questionFallback: 'How do I become a service provider?',
    answerFallback: 'Go to your Profile and tap "Become a Provider". Fill in your service details, category, pricing, and city. Once submitted, your profile will be visible to users looking for services.',
  },
  {
    questionKey: 'help.faq.q5',
    answerKey: 'help.faq.a5',
    questionFallback: 'Is the platform free to use?',
    answerFallback: 'Creating an account, posting requests, and browsing providers is free. Providers can use basic features at no cost. Premium features and promoted listings may require a subscription.',
  },
  {
    questionKey: 'help.faq.q6',
    answerKey: 'help.faq.a6',
    questionFallback: 'How are payments handled?',
    answerFallback: 'Payments are arranged directly between you and the service provider. Nativo helps connect you but does not process payments. Always agree on terms before work begins.',
  },
  {
    questionKey: 'help.faq.q7',
    answerKey: 'help.faq.a7',
    questionFallback: 'How do I leave a review?',
    answerFallback: 'After a service is completed, you can rate and review the provider from their profile page or from your completed request. Honest reviews help other users find quality providers.',
  },
  {
    questionKey: 'help.faq.q8',
    answerKey: 'help.faq.a8',
    questionFallback: 'What if I have a problem with a provider?',
    answerFallback: 'If you experience any issues, you can report the provider through their profile page. Our team reviews all reports and takes appropriate action to maintain platform quality and safety.',
  },
];

function AccordionItem({ item, isOpen, onToggle }: { item: FaqItem; isOpen: boolean; onToggle: () => void }) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <TouchableOpacity style={[styles.accordionItem, { borderBottomColor: colors.borderLight }]} onPress={onToggle} activeOpacity={0.7}>
      <View style={styles.accordionHeader}>
        <Text style={[styles.accordionQuestion, { color: colors.text }]}>{t(item.questionKey) || item.questionFallback}</Text>
        <Ionicons
          name={isOpen ? 'chevron-up' : 'chevron-down'}
          size={20}
          color={colors.textMuted}
        />
      </View>
      {isOpen && (
        <Text style={[styles.accordionAnswer, { color: colors.textSecondary }]}>{t(item.answerKey) || item.answerFallback}</Text>
      )}
    </TouchableOpacity>
  );
}

export default function HelpScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  function toggleItem(index: number) {
    setOpenIndex(openIndex === index ? null : index);
  }

  function handleEmailSupport() {
    Linking.openURL('mailto:support@nativo.de');
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: t('help.title') || 'Help & FAQ', headerLeft: () => (<TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>) }} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={[styles.headerCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <View style={styles.iconCircle}>
            <Ionicons name="help-circle-outline" size={28} color={colors.primary} />
          </View>
          <Text style={[styles.pageTitle, { color: colors.text }]}>{t('help.title') || 'Help & FAQ'}</Text>
          <Text style={[styles.pageSubtitle, { color: colors.textSecondary }]}>{t('help.subtitle') || 'Find answers to common questions'}</Text>
        </View>

        {/* Quick actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={[styles.quickAction, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
            onPress={() => router.push('/(tabs)/requests/new')}
            activeOpacity={0.7}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: colors.infoBg }]}>
              <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
            </View>
            <Text style={[styles.quickActionTitle, { color: colors.text }]}>{t('help.forClients') || 'For Clients'}</Text>
            <Text style={[styles.quickActionDesc, { color: colors.textSecondary }]}>{t('help.clientsDescription') || 'Create a request and find providers'}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickAction, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
            onPress={() => router.push('/become-provider')}
            activeOpacity={0.7}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: colors.successBg }]}>
              <Ionicons name="briefcase-outline" size={24} color={colors.success} />
            </View>
            <Text style={[styles.quickActionTitle, { color: colors.text }]}>{t('help.forProviders') || 'For Providers'}</Text>
            <Text style={[styles.quickActionDesc, { color: colors.textSecondary }]}>{t('help.providersDescription') || 'Register and start earning'}</Text>
          </TouchableOpacity>
        </View>

        {/* FAQ Section */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('help.faqTitle') || 'Frequently Asked Questions'}</Text>
        <View style={[styles.faqContainer, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          {FAQ_ITEMS.map((item, index) => (
            <AccordionItem
              key={index}
              item={item}
              isOpen={openIndex === index}
              onToggle={() => toggleItem(index)}
            />
          ))}
        </View>

        {/* Contact Support */}
        <View style={[styles.supportCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Ionicons name="chatbubbles-outline" size={32} color={colors.primary} />
          <Text style={[styles.supportTitle, { color: colors.text }]}>{t('help.stillNeedHelp') || 'Still need help?'}</Text>
          <Text style={[styles.supportDesc, { color: colors.textSecondary }]}>
            {t('help.contactDescription') || 'Our support team is here to help you with any questions or issues.'}
          </Text>
          <Button
            title={t('help.contactSupport') || 'Contact Support'}
            onPress={handleEmailSupport}
            fullWidth
            style={{ marginTop: 16 }}
          />
          <View style={styles.emailRow}>
            <Ionicons name="mail-outline" size={16} color={colors.textMuted} />
            <Text style={[styles.emailText, { color: colors.textMuted }]}>support@nativo.de</Text>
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
  // Header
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
  pageSubtitle: { fontSize: 14, textAlign: 'center' },
  // Quick actions
  quickActions: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  quickAction: {
    flex: 1, borderRadius: borderRadius.lg,
    padding: 16, borderWidth: 1,
    ...shadows.sm,
  },
  quickActionIcon: {
    width: 44, height: 44, borderRadius: borderRadius.md,
    alignItems: 'center', justifyContent: 'center', marginBottom: 10,
  },
  quickActionTitle: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
  quickActionDesc: { fontSize: 12, lineHeight: 18 },
  // FAQ
  sectionTitle: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
  faqContainer: {
    borderRadius: borderRadius.lg,
    borderWidth: 1, overflow: 'hidden',
    marginBottom: 24,
  },
  accordionItem: {
    borderBottomWidth: 1,
  },
  accordionHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: 16,
  },
  accordionQuestion: { fontSize: 15, fontWeight: '600', flex: 1, marginRight: 12 },
  accordionAnswer: {
    fontSize: 14, lineHeight: 22,
    paddingHorizontal: 16, paddingBottom: 16, paddingTop: 0,
  },
  // Support
  supportCard: {
    borderRadius: borderRadius.lg,
    padding: 24, alignItems: 'center', borderWidth: 1,
    ...shadows.sm,
  },
  supportTitle: { fontSize: 18, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  supportDesc: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  emailRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  emailText: { fontSize: 13, marginLeft: 6 },
});
