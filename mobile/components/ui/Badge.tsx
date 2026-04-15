import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { borderRadius } from '@/lib/theme';

interface BadgeProps {
  label: string;
  color?: string;
  backgroundColor?: string;
  size?: 'sm' | 'md';
  style?: ViewStyle;
  icon?: string;
}

export function Badge({
  label,
  color = '#166534',
  backgroundColor = '#dcfce7',
  size = 'sm',
  style,
  icon,
}: BadgeProps) {
  return (
    <View style={[styles.badge, styles[size], { backgroundColor }, style]}>
      {icon && <Text style={styles.icon}>{icon}</Text>}
      <Text style={[styles.text, styles[`text_${size}`], { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.full,
    alignSelf: 'flex-start',
  },
  sm: {
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  md: {
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  icon: {
    marginRight: 4,
    fontSize: 12,
  },
  text: {
    fontWeight: '600',
  },
  text_sm: {
    fontSize: 12,
  },
  text_md: {
    fontSize: 14,
  },
});
