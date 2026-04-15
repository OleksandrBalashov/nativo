import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Stack, Redirect, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AuthProvider, useAuth } from '@/lib/auth';
import { LanguageProvider } from '@/lib/i18n';
import { ThemeProvider, useTheme } from '@/lib/theme-context';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import { ActivityTracker } from '@/components/ActivityTracker';
import { PushNotificationManager } from '@/components/PushNotificationManager';
import { Button } from '@/components/ui/Button';
import { colors } from '@/lib/theme';

import '../global.css';

export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <View style={errorStyles.container}>
      <Text style={errorStyles.emoji}>⚠️</Text>
      <Text style={errorStyles.title}>Something went wrong</Text>
      <Text style={errorStyles.message}>{error.message}</Text>
      <Button title="Try Again" onPress={retry} style={{ marginTop: 20 }} />
    </View>
  );
}

const errorStyles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    backgroundColor: colors.background,
  },
  emoji: { fontSize: 64, marginBottom: 16 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  message: { fontSize: 14, color: colors.textSecondary, marginTop: 8, textAlign: 'center' },
});

function RootNavigator() {
  const { session, user, isLoading } = useAuth();
  const segments = useSegments();
  const { colors: themeColors } = useTheme();

  if (isLoading) {
    return <LoadingScreen />;
  }

  const inAuthGroup = segments[0] === '(auth)';
  const isOnboarding = segments[0] === 'onboarding';

  if (!session && !inAuthGroup) {
    return <Redirect href="/(auth)/login" />;
  }

  if (session && inAuthGroup) {
    return <Redirect href="/(tabs)" />;
  }

  // Redirect users to onboarding only if they haven't completed it yet
  if (session && user && user.onboarding_completed !== true && !isOnboarding && !inAuthGroup) {
    return <Redirect href="/onboarding" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerStyle: { backgroundColor: themeColors.surface },
        headerTintColor: themeColors.text,
        headerTitleStyle: { fontWeight: '700', color: themeColors.text },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      <Stack.Screen name="bookings" options={{ presentation: 'modal', headerShown: true, title: '' }} />
      <Stack.Screen name="favorites" options={{ presentation: 'modal', headerShown: true, title: '' }} />
      <Stack.Screen name="notifications" options={{ presentation: 'modal', headerShown: true, title: '' }} />
      <Stack.Screen name="become-provider" options={{ presentation: 'modal', headerShown: true, title: '' }} />
      <Stack.Screen name="categories" options={{ headerShown: false }} />
      <Stack.Screen name="help" options={{ presentation: 'modal', headerShown: true, title: '' }} />
      <Stack.Screen name="legal" options={{ headerShown: false }} />
      <Stack.Screen name="requests" options={{ headerShown: false }} />
      <Stack.Screen name="admin" options={{ headerShown: false }} />
    </Stack>
  );
}

function ThemedApp() {
  const { isDark, colors: themeColors } = useTheme();

  return (
    <View style={{ flex: 1, backgroundColor: themeColors.background }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ActivityTracker />
      <PushNotificationManager />
      <RootNavigator />
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <ThemedApp />
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
