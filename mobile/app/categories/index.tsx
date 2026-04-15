import React, { useEffect, useState } from 'react';
import { View, FlatList, StyleSheet, Dimensions, TouchableOpacity } from 'react-native';
import { Stack, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme-context';
import { CategoryCard } from '@/components/cards/CategoryCard';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import type { Category } from '@/lib/types';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - 48 - 12) / 3;

export default function CategoriesScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('sort_order')
      .then(({ data }) => {
        if (data) setCategories(data);
        setLoading(false);
      });
  }, []);

  if (loading) return <LoadingScreen />;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{
        headerShown: true,
        title: t('nav.categories') || 'Categories',
        headerBackTitle: t('common.back') || 'Back',
        headerLeft: () => (
          <TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
        ),
      }} />
      <FlatList
        data={categories}
        numColumns={3}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        columnWrapperStyle={styles.row}
        renderItem={({ item }) => (
          <View style={{ width: CARD_WIDTH }}>
            <CategoryCard
              category={item}
              onPress={() => router.replace({ pathname: '/(tabs)/providers', params: { category: String(item.id) } })}
            />
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { padding: 16 },
  row: { gap: 8, marginBottom: 8 },
});
