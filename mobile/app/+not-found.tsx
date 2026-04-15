import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '@/lib/theme-context';
import { Button } from '@/components/ui/Button';

export default function NotFoundScreen() {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text style={styles.emoji}>🔍</Text>
      <Text style={[styles.title, { color: colors.text }]}>Page not found</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>The page you're looking for doesn't exist</Text>
      <Button
        title="Go Home"
        onPress={() => router.replace('/(tabs)')}
        style={{ marginTop: 20 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  emoji: { fontSize: 64, marginBottom: 16 },
  title: { fontSize: 24, fontWeight: '800' },
  subtitle: { fontSize: 15, marginTop: 8 },
});
