import React from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
} from 'react-native';
import { Stack, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from '@/lib/i18n';
import { borderRadius, shadows } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';

export default function ImpressumScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: true, title: t('legal.impressum.title') || 'Impressum', headerBackTitle: t('common.back') || 'Back', headerLeft: () => (<TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>) }} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header card */}
        <View style={[styles.headerCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <View style={styles.iconCircle}>
            <Ionicons name="business-outline" size={28} color={colors.primary} />
          </View>
          <Text style={[styles.pageTitle, { color: colors.text }]}>{t('legal.impressum.title') || 'Impressum'}</Text>
        </View>

        {/* Company info */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <View style={styles.infoRow}>
            <Ionicons name="business-outline" size={20} color={colors.primary} />
            <Text style={[styles.infoText, { color: colors.text }]}>{t('legal.impressum.company') || 'Nativo Platform'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="mail-outline" size={20} color={colors.primary} />
            <Text style={[styles.infoText, { color: colors.text }]}>{t('legal.impressum.email') || 'Email: info@nativo.eu'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="location-outline" size={20} color={colors.primary} />
            <Text style={[styles.infoText, { color: colors.text }]}>{t('legal.impressum.location') || 'Berlin, Deutschland'}</Text>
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
  card: {
    borderRadius: borderRadius.lg,
    padding: 16, marginBottom: 12,
    borderWidth: 1,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  infoText: { fontSize: 15, fontWeight: '500', marginLeft: 12 },
});
