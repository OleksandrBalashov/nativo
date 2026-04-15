import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, KeyboardAvoidingView, Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

export default function ResetPasswordScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [linkExpired, setLinkExpired] = useState(false);

  useEffect(() => {
    // Handle deep link tokens for password reset
    async function handleDeepLink() {
      try {
        const url = await Linking.getInitialURL();
        if (!url) return;

        const hashPart = url.split('#')[1];
        if (!hashPart) return;

        const params = new URLSearchParams(hashPart);
        const accessToken = params.get('access_token');
        const refreshToken = params.get('refresh_token');
        const type = params.get('type');

        if (type === 'recovery' && accessToken && refreshToken) {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (sessionError) {
            setLinkExpired(true);
          }
        }
      } catch {
        setLinkExpired(true);
      }
    }

    handleDeepLink();
  }, []);

  function validate(): string | null {
    if (!password || !confirmPassword) {
      return t('auth.resetPassword.fillAllFields') || 'Please fill in all fields';
    }
    if (password.length < 8) {
      return t('auth.register.passwordLength') || 'Password must be at least 8 characters';
    }
    if (!/[A-Z]/.test(password)) {
      return t('auth.register.passwordUppercase') || 'Password must contain an uppercase letter';
    }
    if (!/[a-z]/.test(password)) {
      return t('auth.register.passwordLowercase') || 'Password must contain a lowercase letter';
    }
    if (!/[0-9]/.test(password)) {
      return t('auth.register.passwordNumber') || 'Password must contain a number';
    }
    if (password !== confirmPassword) {
      return t('auth.register.passwordMismatch') || 'Passwords do not match';
    }
    return null;
  }

  async function handleResetPassword() {
    setError('');
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      if (
        updateError.message.includes('expired') ||
        updateError.message.includes('invalid')
      ) {
        setLinkExpired(true);
      } else {
        setError(updateError.message);
      }
    } else {
      setSuccess(true);
    }
    setLoading(false);
  }

  if (linkExpired) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
        <View style={styles.centerContainer}>
          <Ionicons name="time-outline" size={64} color={colors.error} />
          <Text style={[styles.centerTitle, { color: colors.text }]}>
            {t('auth.resetPassword.linkExpired') || 'Link Expired'}
          </Text>
          <Text style={[styles.centerText, { color: colors.textSecondary }]}>
            {t('auth.resetPassword.linkExpiredText') || 'This password reset link has expired. Please request a new one.'}
          </Text>
          <Button
            title={t('auth.forgotPassword.title') || 'Request New Link'}
            onPress={() => router.replace('/(auth)/forgot-password')}
            variant="primary"
            style={{ marginTop: 24 }}
          />
          <Button
            title={t('auth.login.title') || 'Back to Login'}
            onPress={() => router.replace('/(auth)/login')}
            variant="ghost"
            style={{ marginTop: 12 }}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (success) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
        <View style={styles.centerContainer}>
          <View style={[styles.successIcon, { backgroundColor: colors.successBg }]}>
            <Ionicons name="checkmark-circle" size={72} color={colors.success} />
          </View>
          <Text style={[styles.centerTitle, { color: colors.text }]}>
            {t('auth.resetPassword.success') || 'Password Updated'}
          </Text>
          <Text style={[styles.centerText, { color: colors.textSecondary }]}>
            {t('auth.resetPassword.successText') || 'Your password has been successfully updated. You can now sign in with your new password.'}
          </Text>
          <Button
            title={t('auth.login.title') || 'Sign In'}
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
        <ScrollView keyboardDismissMode="on-drag" contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Ionicons name="lock-closed-outline" size={48} color={colors.primary} />
            <Text style={[styles.title, { color: colors.text }]}>
              {t('auth.resetPassword.title') || 'Set New Password'}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {t('auth.resetPassword.subtitle') || 'Enter your new password below'}
            </Text>
          </View>

          {error ? (
            <View style={[styles.errorBox, { backgroundColor: colors.errorBg }]}>
              <Ionicons name="alert-circle" size={18} color={colors.error} />
              <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
            </View>
          ) : null}

          <Input
            label={t('auth.resetPassword.newPassword') || 'New Password'}
            placeholder="••••••••"
            icon="lock-closed-outline"
            value={password}
            onChangeText={setPassword}
            isPassword
            helper={t('auth.register.passwordHint') || 'Min 8 chars, uppercase, lowercase, number'}
            required
          />

          <Input
            label={t('auth.resetPassword.confirmPassword') || 'Confirm New Password'}
            placeholder="••••••••"
            icon="lock-closed-outline"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            isPassword
            required
          />

          <Button
            title={t('auth.resetPassword.submit') || 'Update Password'}
            onPress={handleResetPassword}
            loading={loading}
            fullWidth
            size="lg"
          />

          <Button
            title={t('common.back') || 'Back'}
            onPress={() => router.replace('/(auth)/login')}
            variant="ghost"
            style={{ marginTop: 12 }}
            fullWidth
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: { padding: 24, paddingTop: 40 },
  header: { alignItems: 'center', marginBottom: 32 },
  title: { fontSize: 26, fontWeight: '800', marginTop: 16 },
  subtitle: { fontSize: 15, marginTop: 6, textAlign: 'center' },
  errorBox: {
    flexDirection: 'row', alignItems: 'center',
    padding: 12, borderRadius: borderRadius.lg, marginBottom: 16,
  },
  errorText: { fontSize: 14, marginLeft: 8, flex: 1 },
  centerContainer: {
    flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32,
  },
  centerTitle: { fontSize: 24, fontWeight: '800', marginTop: 16 },
  centerText: {
    fontSize: 15, textAlign: 'center', marginTop: 8, lineHeight: 22,
  },
  successIcon: {
    width: 96, height: 96, borderRadius: 48,
    alignItems: 'center', justifyContent: 'center',
  },
});
