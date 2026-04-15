import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { borderRadius, spacing } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import type { RecentSearch } from '@/hooks/useRecentSearches';

interface RecentSearchesProps {
  searches: RecentSearch[];
  onSelect: (query: string) => void;
  onRemove: (query: string) => void;
  onClearAll: () => void;
}

export function RecentSearches({ searches, onSelect, onRemove, onClearAll }: RecentSearchesProps) {
  const { colors } = useTheme();

  if (searches.length === 0) return null;

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.textSecondary }]}>Recent searches</Text>
        <TouchableOpacity onPress={onClearAll} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={[styles.clearAll, { color: colors.primary }]}>Clear all</Text>
        </TouchableOpacity>
      </View>

      {searches.map((item) => (
        <TouchableOpacity
          key={`${item.query}-${item.timestamp}`}
          style={styles.row}
          activeOpacity={0.6}
          onPress={() => onSelect(item.query)}
        >
          <Ionicons name="time-outline" size={18} color={colors.textMuted} style={styles.rowIcon} />
          <Text style={[styles.rowText, { color: colors.text }]} numberOfLines={1}>
            {item.query}
          </Text>
          <TouchableOpacity
            onPress={() => onRemove(item.query)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.removeBtn}
          >
            <Ionicons name="close" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    paddingVertical: spacing.sm,
    marginTop: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  clearAll: {
    fontSize: 13,
    fontWeight: '500',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.base,
  },
  rowIcon: {
    marginRight: spacing.md,
  },
  rowText: {
    flex: 1,
    fontSize: 15,
  },
  removeBtn: {
    padding: spacing.xs,
    marginLeft: spacing.sm,
  },
});
