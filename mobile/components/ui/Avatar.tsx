import React from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { colors, borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { getInitials } from '@/lib/utils';

interface AvatarProps {
  uri?: string | null;
  name: string;
  size?: number;
  showOnline?: boolean;
}

export function Avatar({ uri, name, size = 44, showOnline = false }: AvatarProps) {
  const { colors: themeColors } = useTheme();
  const initials = getInitials(name || 'U');

  return (
    <View style={{ width: size, height: size }}>
      {uri ? (
        <Image
          source={{ uri }}
          style={[
            styles.image,
            { width: size, height: size, borderRadius: size / 2, backgroundColor: themeColors.borderLight },
          ]}
        />
      ) : (
        <View
          style={[
            styles.fallback,
            { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primary },
          ]}
        >
          <Text style={[styles.initials, { fontSize: size * 0.36 }]}>{initials}</Text>
        </View>
      )}
      {showOnline && (
        <View style={[styles.onlineDot, { borderColor: themeColors.surface }]} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  image: {},
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: '#ffffff',
    fontWeight: '700',
  },
  onlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.success,
    borderWidth: 2,
  },
});
