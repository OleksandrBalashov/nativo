import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { Button } from '../ui/Button';

interface ErrorScreenProps {
  message?: string;
  onRetry?: () => void;
}

export function ErrorScreen({ message = 'Something went wrong', onRetry }: ErrorScreenProps) {
  const { colors: themeColors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: themeColors.background }]}>
      <Ionicons name="alert-circle-outline" size={64} color={colors.error} />
      <Text style={[styles.message, { color: themeColors.textSecondary }]}>{message}</Text>
      {onRetry && (
        <Button title="Try again" onPress={onRetry} variant="outline" style={{ marginTop: 16 }} />
      )}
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
  message: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 12,
  },
});
