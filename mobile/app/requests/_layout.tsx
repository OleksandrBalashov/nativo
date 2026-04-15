import React from 'react';
import { Stack } from 'expo-router';
import { useTheme } from '@/lib/theme-context';

export default function RequestsStandaloneLayout() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700', color: colors.text },
        headerShadowVisible: false,
      }}
    />
  );
}
