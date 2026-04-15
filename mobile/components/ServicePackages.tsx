import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/lib/theme-context';
import { useTranslation } from '@/lib/i18n';
import { borderRadius } from '@/lib/theme';

export interface ServicePackage {
  id: string;
  tier: 'basic' | 'standard' | 'premium';
  title: string;
  description: string | null;
  price: number;
  currency: string;
  delivery_time: string | null;
  features: string[];
}

interface ServicePackagesProps {
  packages: ServicePackage[];
}

export function ServicePackages({ packages }: ServicePackagesProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  if (!packages || packages.length === 0) return null;

  const sorted = [...packages].sort((a, b) => {
    const order = { basic: 0, standard: 1, premium: 2 };
    return order[a.tier] - order[b.tier];
  });

  function getTierColors(tier: 'basic' | 'standard' | 'premium') {
    switch (tier) {
      case 'basic':
        return {
          badge: colors.borderLight,
          badgeText: colors.textSecondary,
          border: colors.borderLight,
          price: colors.text,
        };
      case 'standard':
        return {
          badge: colors.infoBg,
          badgeText: colors.primary,
          border: colors.primary + '50',
          price: colors.primary,
        };
      case 'premium':
        return {
          badge: colors.warningBg,
          badgeText: colors.warning,
          border: colors.warning + '80',
          price: colors.warning,
        };
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Ionicons name="cube-outline" size={20} color={colors.primary} />
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {t('packages.title') || 'Service Packages'}
        </Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll}>
        {sorted.map((pkg) => {
          const tierColors = getTierColors(pkg.tier);
          const isPopular = pkg.tier === 'standard';
          const tierLabel = t(`packages.${pkg.tier}`) || pkg.tier;

          return (
            <View
              key={pkg.id}
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: tierColors.border,
                  ...(isPopular && { borderWidth: 2 }),
                },
              ]}
            >
              {isPopular && (
                <View style={[styles.popularBadge, { backgroundColor: colors.primary }]}>
                  <Text style={styles.popularText}>
                    {t('packages.popular') || 'Popular'}
                  </Text>
                </View>
              )}

              <View style={[styles.tierBadge, { backgroundColor: tierColors.badge }]}>
                <Text style={[styles.tierText, { color: tierColors.badgeText }]}>
                  {tierLabel}
                </Text>
              </View>

              <Text style={[styles.pkgTitle, { color: colors.text }]} numberOfLines={2}>
                {pkg.title}
              </Text>

              {pkg.description && (
                <Text style={[styles.pkgDescription, { color: colors.textSecondary }]} numberOfLines={2}>
                  {pkg.description}
                </Text>
              )}

              <Text style={[styles.price, { color: tierColors.price }]}>
                {Number(pkg.price).toLocaleString('de-DE')}
                <Text style={[styles.currency, { color: colors.textSecondary }]}> {pkg.currency}</Text>
              </Text>

              {pkg.delivery_time && (
                <Text style={[styles.deliveryTime, { color: colors.textSecondary }]}>
                  {t('packages.deliveryTime') || 'Delivery time'}: {pkg.delivery_time}
                </Text>
              )}

              {pkg.features.length > 0 && (
                <View style={styles.featuresList}>
                  {pkg.features.slice(0, 4).map((feature, i) => (
                    <View key={i} style={styles.featureRow}>
                      <Ionicons name="checkmark" size={14} color={colors.success} />
                      <Text style={[styles.featureText, { color: colors.text }]} numberOfLines={1}>
                        {feature}
                      </Text>
                    </View>
                  ))}
                  {pkg.features.length > 4 && (
                    <Text style={[styles.moreFeatures, { color: colors.textSecondary }]}>
                      +{pkg.features.length - 4} more
                    </Text>
                  )}
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    marginTop: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  scroll: {
    marginHorizontal: -4,
  },
  card: {
    width: 220,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    padding: 16,
    marginHorizontal: 4,
    marginBottom: 4,
    position: 'relative',
  },
  popularBadge: {
    position: 'absolute',
    top: -10,
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 2,
    borderRadius: 100,
  },
  popularText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  tierBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
    marginBottom: 8,
  },
  tierText: {
    fontSize: 11,
    fontWeight: '600',
  },
  pkgTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  pkgDescription: {
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 8,
  },
  price: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 4,
  },
  currency: {
    fontSize: 13,
    fontWeight: '400',
  },
  deliveryTime: {
    fontSize: 11,
    marginBottom: 10,
  },
  featuresList: {
    gap: 4,
    marginTop: 8,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  featureText: {
    fontSize: 12,
    flex: 1,
  },
  moreFeatures: {
    fontSize: 11,
    marginTop: 2,
  },
});
