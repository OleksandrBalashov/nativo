import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity,
} from 'react-native';
import { Stack, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { borderRadius, shadows } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { getCategoryName } from '@/lib/utils';
import { Select } from '@/components/ui/Select';
import { GERMAN_CITIES } from '@/lib/constants';
import type { Category } from '@/lib/types';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nativo.de';

interface PriceData {
  category_id: number;
  category: any;
  provider_count: number;
  avg_price_from: number | null;
  avg_price_to: number | null;
  min_price: number | null;
  max_price: number | null;
}

export default function PriceCalculatorScreen() {
  const { colors } = useTheme();
  const { t, language } = useTranslation();
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [city, setCity] = useState(user?.city || '');
  const [prices, setPrices] = useState<PriceData[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.from('categories').select('*').eq('is_active', true).order('sort_order')
      .then(({ data }) => { if (data) setCategories(data); });
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchPrices() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (categoryId) {
          const cat = categories.find((c) => String(c.id) === categoryId);
          if (cat) params.set('category', cat.slug);
        }
        if (city) params.set('city', city);

        const res = await fetch(`${API_URL}/api/prices/average?${params.toString()}`);
        if (res.ok && !cancelled) {
          const data = await res.json();
          setPrices(data.prices || []);
        }
      } catch {}
      if (!cancelled) setLoading(false);
    }
    fetchPrices();
    return () => { cancelled = true; };
  }, [categoryId, city, categories]);

  const categoryOptions = [
    { label: t('common.all') || 'All categories', value: '' },
    ...categories.map((c) => ({ label: getCategoryName(c, language), value: String(c.id) })),
  ];

  const cityOptions = [
    { label: t('providers.list.allCities') || 'All cities', value: '' },
    ...GERMAN_CITIES.map((c) => ({ label: c, value: c })),
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{
        headerShown: true,
        title: t('calculator.title') || 'Price Calculator',
        headerBackTitle: t('common.back') || 'Back',
        headerLeft: () => (
          <TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
        ),
      }} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.infoCard, shadows.sm, { backgroundColor: colors.surface }]}>
          <Ionicons name="calculator-outline" size={28} color={colors.primary} />
          <Text style={[styles.infoTitle, { color: colors.text }]}>{t('calculator.subtitle') || 'Compare service prices'}</Text>
          <Text style={[styles.infoText, { color: colors.textSecondary }]}>
            {t('calculator.description') || 'See average prices for services in your area based on real provider data.'}
          </Text>
        </View>

        <Select
          label={t('requests.create.category') || 'Category'}
          placeholder={t('common.all') || 'All'}
          options={categoryOptions}
          value={categoryId}
          onChange={setCategoryId}
        />

        <Select
          label={t('requests.create.city') || 'City'}
          placeholder={t('providers.list.allCities') || 'All cities'}
          options={cityOptions}
          value={city}
          onChange={setCity}
        />

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 32 }} />
        ) : prices.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>📊</Text>
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              {t('calculator.noData') || 'No price data available for this selection'}
            </Text>
          </View>
        ) : (
          prices.map((item) => {
            const catName = item.category
              ? (item.category[`name_${language}`] || item.category.name_en || item.category.name_uk)
              : t('requests.card.defaultCategory') || 'Other';

            return (
              <View key={item.category_id} style={[styles.priceCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <View style={styles.priceCardHeader}>
                  <Text style={[styles.priceCardCategory, { color: colors.text }]}>{catName}</Text>
                  <Text style={[styles.providerCount, { color: colors.textMuted }]}>
                    {item.provider_count} {t('calculator.providers') || 'providers'}
                  </Text>
                </View>

                <View style={styles.priceRow}>
                  <View style={styles.priceItem}>
                    <Text style={[styles.priceItemLabel, { color: colors.textSecondary }]}>{t('calculator.average') || 'Average'}</Text>
                    <Text style={[styles.priceItemValue, { color: colors.primary }]}>
                      {item.avg_price_from != null ? `€${item.avg_price_from}` : '-'}
                      {item.avg_price_to != null ? ` — €${item.avg_price_to}` : ''}
                    </Text>
                  </View>
                  <View style={[styles.priceDivider, { backgroundColor: colors.borderLight }]} />
                  <View style={styles.priceItem}>
                    <Text style={[styles.priceItemLabel, { color: colors.textSecondary }]}>{t('calculator.range') || 'Range'}</Text>
                    <Text style={[styles.priceItemValue, { color: colors.primary }]}>
                      {item.min_price != null ? `€${item.min_price}` : '-'}
                      {item.max_price != null ? ` — €${item.max_price}` : ''}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: 16 },
  infoCard: {
    borderRadius: borderRadius.xl,
    padding: 20,
    alignItems: 'center',
    marginBottom: 20,
  },
  infoTitle: {
    fontSize: 18, fontWeight: '700',
    marginTop: 8, marginBottom: 4,
  },
  infoText: {
    fontSize: 14, textAlign: 'center', lineHeight: 20,
  },
  emptyState: { alignItems: 'center', marginTop: 40 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { fontSize: 15, textAlign: 'center' },
  priceCard: {
    borderRadius: borderRadius.xl,
    padding: 16,
    marginTop: 12,
    borderWidth: 1,
  },
  priceCardHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 12,
  },
  priceCardCategory: { fontSize: 16, fontWeight: '700' },
  providerCount: { fontSize: 12 },
  priceRow: { flexDirection: 'row', alignItems: 'center' },
  priceItem: { flex: 1, alignItems: 'center' },
  priceItemLabel: { fontSize: 12, marginBottom: 4 },
  priceItemValue: { fontSize: 18, fontWeight: '800' },
  priceDivider: { width: 1, height: 32 },
});
