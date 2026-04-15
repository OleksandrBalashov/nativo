import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, borderRadius, spacing } from '@/lib/theme';

/** All supported guarantee types */
export type GuaranteeKey =
  | 'punctuality'
  | 'money_back'
  | 'satisfaction'
  | 'insurance'
  | 'warranty';

interface GuaranteeConfig {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  color: string;
  bg: string;
}

const guaranteeConfig: Record<GuaranteeKey, GuaranteeConfig> = {
  punctuality: {
    icon: 'time-outline',
    label: 'Punctuality Guarantee',
    color: colors.info,
    bg: colors.infoBg,
  },
  money_back: {
    icon: 'cash-outline',
    label: 'Money-Back Guarantee',
    color: colors.success,
    bg: colors.successBg,
  },
  satisfaction: {
    icon: 'happy-outline',
    label: 'Satisfaction Guarantee',
    color: colors.primary,
    bg: '#e8edff',
  },
  insurance: {
    icon: 'shield-checkmark-outline',
    label: 'Insurance Coverage',
    color: colors.warning,
    bg: colors.warningBg,
  },
  warranty: {
    icon: 'construct-outline',
    label: 'Warranty Included',
    color: '#7c3aed',
    bg: '#ede9fe',
  },
};

interface ServiceGuaranteeProps {
  /** Array of guarantee keys to display */
  guarantees: GuaranteeKey[];
}

/**
 * Renders a horizontal scrollable row of guarantee chips.
 * Each chip shows an Ionicon and a short label.
 */
export function ServiceGuarantee({ guarantees }: ServiceGuaranteeProps) {
  if (!guarantees || guarantees.length === 0) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {guarantees.map((key) => {
        const config = guaranteeConfig[key];
        if (!config) return null;

        return (
          <View
            key={key}
            style={[styles.chip, { backgroundColor: config.bg }]}
          >
            <Ionicons name={config.icon} size={14} color={config.color} />
            <Text style={[styles.label, { color: config.color }]}>
              {config.label}
            </Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

/**
 * Derive guarantee keys from a provider's attributes.
 *
 * Rules:
 *  - verified provider  -> "satisfaction"
 *  - rating >= 4.5      -> "punctuality"
 *  - has_gewerbe (proxy for level >= 3, business-registered) -> "insurance"
 *  - can_invoice         -> "warranty"
 *  - If the provider is active but none of the above matched, show "money_back"
 *    so there is always at least one badge.
 */
export function deriveGuarantees(provider: {
  is_verified?: boolean;
  rating?: number;
  has_gewerbe?: boolean;
  can_invoice?: boolean;
  is_active?: boolean;
}): GuaranteeKey[] {
  const keys: GuaranteeKey[] = [];

  if (provider.is_verified) {
    keys.push('satisfaction');
  }
  if ((provider.rating ?? 0) >= 4.5) {
    keys.push('punctuality');
  }
  if (provider.has_gewerbe) {
    keys.push('insurance');
  }
  if (provider.can_invoice) {
    keys.push('warranty');
  }

  // Ensure at least one badge for active providers
  if (keys.length === 0 && provider.is_active) {
    keys.push('money_back');
  }

  return keys;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingRight: spacing.base,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: borderRadius.full,
    gap: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
});
