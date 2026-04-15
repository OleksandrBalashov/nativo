import React, { useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ExpoLinking from 'expo-linking';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

export default function ForgotPasswordScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function handleReset() {
    setError('');
    if (!email) {
      setError(t('auth.forgotPassword.enterEmail') || 'Please enter your email');
      return;
    }
    setLoading(true);
    const redirectTo = ExpoLinking.createURL('reset-password');
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo,
    });
    if (err) {
      setError(err.message);
    } else {
      setSent(true);
    }
    setLoading(false);
  }

  if (sent) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
        <View style={styles.successContainer}>
          <Ionicons name="mail-outline" size={64} color={colors.primary} />
          <Text style={[styles.successTitle, { color: colors.text }]}>
            {t('auth.forgotPassword.sent') || 'Email sent!'}
          </Text>
          <Text style={[styles.successText, { color: colors.textSecondary }]}>
            {t('auth.forgotPassword.checkInbox') || 'Check your inbox for a password reset link.'}
          </Text>
          <Button
            title={t('auth.login.title') || 'Back to Login'}
            onPress={() => router.replace('/(auth)/login')}
            variant="primary"
            style={{ marginTop: 24 }}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <View style={styles.content}>
          <View style={styles.header}>
            <Ionicons name="key-outline" size={48} color={colors.primary} />
            <Text style={[styles.title, { color: colors.text }]}>
              {t('auth.forgotPassword.title') || 'Reset Password'}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {t('auth.forgotPassword.subtitle') || 'Enter your email to receive a reset link'}
            </Text>
          </View>

          {error ? (
            <View style={[styles.errorBox, { backgroundColor: colors.errorBg }]}>
              <Ionicons name="alert-circle" size={18} color={colors.error} />
              <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
            </View>
          ) : null}

          <Input
            label={t('auth.login.email') || 'Email'}
            placeholder="email@example.com"
            icon="mail-outline"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <Button
            title={t('auth.forgotPassword.submit') || 'Send Reset Link'}
            onPress={handleReset}
            loading={loading}
            fullWidth
            size="lg"
          />

          <Button
            title={t('common.back') || 'Back'}
            onPress={() => router.back()}
            variant="ghost"
            style={{ marginTop: 12 }}
            fullWidth
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  content: { flex: 1, padding: 24, justifyContent: 'center' },
  header: { alignItems: 'center', marginBottom: 32 },
  title: { fontSize: 26, fontWeight: '800', marginTop: 16 },
  subtitle: { fontSize: 15, marginTop: 6, textAlign: 'center' },
  errorBox: {
    flexDirection: 'row', alignItems: 'center',
    padding: 12, borderRadius: borderRadius.lg, marginBottom: 16,
  },
  errorText: { fontSize: 14, marginLeft: 8, flex: 1 },
  successContainer: {
    flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32,
  },
  successTitle: { fontSize: 24, fontWeight: '800', marginTop: 16 },
  successText: {
    fontSize: 15, textAlign: 'center', marginTop: 8, lineHeight: 22,
  },
});
