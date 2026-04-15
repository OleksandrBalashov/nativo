import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { borderRadius, shadows } from '@/lib/theme';
import { formatPriceRange, getCategoryName, truncate } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme-context';
import { SERVICE_LANGUAGES } from '@/lib/constants';
import { Avatar } from '../ui/Avatar';
import { RatingDisplay } from '../ui/Rating';
import { Badge } from '../ui/Badge';
import { ProviderLevelBadge } from '../ProviderLevelBadge';
import type { ProviderWithUser } from '@/lib/types';

const LANG_FLAGS: Record<string, string> = {
  uk: '🇺🇦', ru: '🇷🇺', de: '🇩🇪', en: '🇬🇧', pl: '🇵🇱',
  cs: '🇨🇿', ro: '🇷🇴', bg: '🇧🇬', hu: '🇭🇺', tr: '🇹🇷',
  ka: '🇬🇪', hy: '🇦🇲',
};

interface ProviderCardProps {
  provider: ProviderWithUser;
  onPress: () => void;
  onMessage?: () => void;
  compact?: boolean;
}

export function ProviderCard({ provider, onPress, onMessage, compact = false }: ProviderCardProps) {
  const { language, t } = useTranslation();
  const { colors } = useTheme();
  const userName = provider.users?.full_name || 'Provider';
  const categoryName = getCategoryName(provider.categories, language);

  // Show up to 3 language badges (flag emoji + short name)
  const spokenLangs = (provider as any).languages_spoken as string[] | undefined;
  const langBadges = spokenLangs
    ? spokenLangs
        .slice(0, compact ? 2 : 3)
        .map((code) => {
          const flag = LANG_FLAGS[code] ?? '🌐';
          const langEntry = SERVICE_LANGUAGES.find((l) => l.code === code);
          const labelKey = `label_${language}` as keyof typeof langEntry;
          const label = langEntry ? ((langEntry as any)[labelKey] || langEntry.label_en) : code.toUpperCase();
          return { code, flag, label };
        })
    : [];

  return (
    <TouchableOpacity
      style={[
        styles.card,
        compact ? styles.cardCompact : styles.cardRegular,
        shadows.sm,
        { backgroundColor: colors.surface, borderColor: colors.borderLight },
      ]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.header}>
        <Avatar uri={provider.users?.avatar_url} name={userName} size={compact ? 40 : 48} />
        <View style={styles.headerInfo}>
          <View style={styles.nameRow}>
            <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>{userName}</Text>
            {provider.is_verified && (
              <Ionicons name="checkmark-circle" size={16} color={colors.primary} style={{ marginLeft: 4 }} />
            )}
          </View>
          <Text style={[styles.category, { color: colors.textSecondary }]} numberOfLines={1}>{categoryName}</Text>
        </View>
      </View>

      <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>{provider.title}</Text>

      {!compact && (
        <Text style={[styles.description, { color: colors.textSecondary }]} numberOfLines={2}>
          {provider.description ? truncate(provider.description, 100) : ' '}
        </Text>
      )}

      <View style={[styles.tags, compact ? styles.tagsCompact : styles.tagsRegular]}>
        <ProviderLevelBadge
          isVerified={provider.is_verified}
          rating={provider.rating || 0}
          reviewsCount={provider.reviews_count || 0}
          completedOrders={(provider as any).completed_orders || 0}
          size="sm"
        />
        {provider.has_gewerbe && (
          <Badge label={t('providers.profile.gewerbe') || 'Gewerbe'} icon="📋" backgroundColor={colors.successBg} color={colors.success} />
        )}
        {provider.can_invoice && (
          <Badge label={t('providers.profile.invoice') || 'Invoice'} icon="🧾" backgroundColor={colors.infoBg} color={colors.info} />
        )}
        {!compact && langBadges.map(({ code, flag, label }) => (
          <Badge key={code} label={`${flag} ${label}`} backgroundColor={colors.infoBg} color={colors.info} />
        ))}
      </View>

      <View style={styles.footer}>
        <View style={styles.footerLeft}>
          <RatingDisplay rating={provider.rating} count={provider.reviews_count} size={14} />
          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
            <Text style={[styles.city, { color: colors.textSecondary }]} numberOfLines={1}>{provider.city}</Text>
          </View>
        </View>
        <Text style={[styles.price, { color: colors.primary }]} numberOfLines={1}>
          {formatPriceRange(provider.price_from, provider.price_to, provider.price_unit, language)}
        </Text>
      </View>

      {onMessage && (
        <TouchableOpacity style={[styles.messageBtn, { borderTopColor: colors.borderLight }]} onPress={onMessage} activeOpacity={0.7}>
          <Ionicons name="chatbubble-outline" size={16} color={colors.primary} />
          <Text style={[styles.messageBtnText, { color: colors.primary }]}>{t('providers.contact') || 'Contact'}</Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: borderRadius.xl,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardRegular: {
    minHeight: 230,
  },
  cardCompact: {
    minHeight: 180,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  headerInfo: {
    flex: 1,
    marginLeft: 12,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
  },
  category: {
    fontSize: 13,
    marginTop: 2,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 4,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
    minHeight: 40,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
    overflow: 'hidden',
  },
  tagsRegular: {
    minHeight: 46,
    maxHeight: 46,
  },
  tagsCompact: {
    minHeight: 22,
    maxHeight: 22,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 'auto',
  },
  footerLeft: {
    flex: 1,
    marginRight: 8,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  city: {
    fontSize: 13,
    marginLeft: 2,
    flexShrink: 1,
  },
  price: {
    fontSize: 16,
    fontWeight: '700',
    flexShrink: 0,
  },
  messageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  messageBtnText: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
});
