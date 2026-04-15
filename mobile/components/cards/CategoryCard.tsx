import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { borderRadius, shadows } from '@/lib/theme';
import { getCategoryName, categoryIcons } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme-context';
import type { Category } from '@/lib/types';

interface CategoryCardProps {
  category: Category;
  onPress: () => void;
  compact?: boolean;
}

export function CategoryCard({ category, onPress, compact = false }: CategoryCardProps) {
  const { language } = useTranslation();
  const { colors } = useTheme();
  const name = getCategoryName(category, language);
  const icon = category.icon || categoryIcons[category.slug] || '📋';

  if (compact) {
    return (
      <TouchableOpacity
        style={[styles.chipContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}
        onPress={onPress}
        activeOpacity={0.7}
      >
        <Text style={styles.chipIcon}>{icon}</Text>
        <Text style={[styles.chipText, { color: colors.text }]} numberOfLines={1}>{name}</Text>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      style={[styles.card, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Text style={styles.icon}>{icon}</Text>
      <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>{name}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: borderRadius.xl,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    height: 96,
  },
  icon: {
    fontSize: 32,
    marginBottom: 8,
  },
  name: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  chipContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.full,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    marginRight: 8,
  },
  chipIcon: {
    fontSize: 16,
    marginRight: 6,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '500',
  },
});
