import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { borderRadius } from '@/lib/theme';
import { useTranslation } from '@/lib/i18n';

type ProviderTier = 'new' | 'verified' | 'established' | 'top';

interface ProviderLevelBadgeProps {
  isVerified: boolean;
  rating: number;
  reviewsCount: number;
  completedOrders?: number;
  size?: 'sm' | 'md';
  showLabel?: boolean;
}

function calculateTier(props: ProviderLevelBadgeProps): ProviderTier {
  const { isVerified, rating, reviewsCount, completedOrders = 0 } = props;
  if (isVerified && rating >= 4.8 && reviewsCount >= 25 && completedOrders >= 25) return 'top';
  if (isVerified && rating >= 4.5 && reviewsCount >= 10 && completedOrders >= 10) return 'established';
  if (isVerified && reviewsCount >= 3) return 'verified';
  return 'new';
}

const tierConfig: Record<ProviderTier, {
  icon: keyof typeof Ionicons.glyphMap;
  bg: string;
  color: string;
  labelKey: string;
}> = {
  new: { icon: 'person-outline', bg: '#f3f4f6', color: '#6b7280', labelKey: 'providers.level.new' },
  verified: { icon: 'checkmark-circle', bg: '#dcfce7', color: '#16a34a', labelKey: 'providers.level.verified' },
  established: { icon: 'ribbon', bg: '#dbeafe', color: '#2563eb', labelKey: 'providers.level.established' },
  top: { icon: 'trophy', bg: '#fef3c7', color: '#d97706', labelKey: 'providers.level.top' },
};

const fallbackLabels: Record<ProviderTier, string> = {
  new: 'New',
  verified: 'Verified',
  established: 'Established',
  top: 'Top Master',
};

export function ProviderLevelBadge(props: ProviderLevelBadgeProps) {
  const { size = 'sm', showLabel = true } = props;
  const { t } = useTranslation();
  const tier = calculateTier(props);

  if (tier === 'new' && !showLabel) return null;

  const config = tierConfig[tier];
  const iconSize = size === 'sm' ? 12 : 14;
  const label = t(config.labelKey) || fallbackLabels[tier];

  return (
    <View style={[styles.badge, { backgroundColor: config.bg }, size === 'md' && styles.badgeMd]}>
      <Ionicons name={config.icon} size={iconSize} color={config.color} />
      {showLabel && (
        <Text style={[styles.label, { color: config.color }, size === 'md' && styles.labelMd]}>
          {label}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
    gap: 4,
  },
  badgeMd: {
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
  },
  labelMd: {
    fontSize: 13,
  },
});
