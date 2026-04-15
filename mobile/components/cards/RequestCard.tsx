import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { borderRadius, shadows } from '@/lib/theme';
import { formatRelativeTime, statusColors, statusLabels, getCategoryName, truncate } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme-context';
import { Badge } from '../ui/Badge';
import type { RequestWithRelations } from '@/lib/types';

interface RequestCardProps {
  request: RequestWithRelations;
  onPress: () => void;
}

export function RequestCard({ request, onPress }: RequestCardProps) {
  const { t, language } = useTranslation();
  const { colors } = useTheme();
  const categoryName = getCategoryName(request.categories, language);
  const sc = statusColors[request.status] || statusColors.open;
  const sl = statusLabels[language]?.[request.status] || request.status;

  return (
    <TouchableOpacity style={[styles.card, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.statusBar, { backgroundColor: sc.bg }]} />

      <View style={styles.content}>
        <View style={styles.headerRow}>
          <Badge label={sl} backgroundColor={sc.bg} color={sc.text} />
          {request.is_urgent && (
            <Badge label={t('requests.urgent') || 'Urgent'} icon="🔥" backgroundColor={colors.warningBg} color={colors.warning} style={{ marginLeft: 6 }} />
          )}
        </View>

        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>{request.title}</Text>

        <View style={styles.metaRow}>
          {categoryName ? (
            <View style={styles.metaItem}>
              <Ionicons name="folder-outline" size={14} color={colors.textSecondary} />
              <Text style={[styles.metaText, { color: colors.textSecondary }]}>{categoryName}</Text>
            </View>
          ) : null}
          <View style={styles.metaItem}>
            <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
            <Text style={[styles.metaText, { color: colors.textSecondary }]}>{request.city}</Text>
          </View>
        </View>

        <Text style={[styles.description, { color: colors.textSecondary }]} numberOfLines={2}>
          {request.description ? truncate(request.description, 120) : ' '}
        </Text>

        <View style={styles.footer}>
          <View style={styles.footerLeft}>
            {(request.budget_from || request.budget_to) ? (
              <Text style={[styles.budget, { color: colors.primary }]}>
                {request.budget_from && request.budget_to
                  ? `${request.budget_from}-${request.budget_to}€`
                  : request.budget_from
                    ? `${t('requests.budgetFromLabel') || 'from'} ${request.budget_from}€`
                    : `${t('requests.budgetToLabel') || 'up to'} ${request.budget_to}€`}
              </Text>
            ) : null}
            <View style={styles.responseRow}>
              <Ionicons name="chatbox-outline" size={14} color={colors.textSecondary} />
              <Text style={[styles.responseCount, { color: colors.textSecondary }]}>{request.responses_count}</Text>
            </View>
          </View>
          <Text style={[styles.time, { color: colors.textMuted }]}>{formatRelativeTime(request.created_at, language)}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    marginBottom: 12,
    borderWidth: 1,
    minHeight: 190,
  },
  statusBar: {
    height: 4,
  },
  content: {
    padding: 14,
    minHeight: 186,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    flexWrap: 'wrap',
    gap: 10,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaText: {
    fontSize: 13,
    marginLeft: 4,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 10,
    minHeight: 40,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  budget: {
    fontSize: 15,
    fontWeight: '700',
  },
  responseRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  responseCount: {
    fontSize: 13,
    marginLeft: 4,
  },
  time: {
    fontSize: 12,
  },
});
