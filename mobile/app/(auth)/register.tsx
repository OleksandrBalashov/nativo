import React, { useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, KeyboardAvoidingView,
  Platform, TouchableOpacity, Alert, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { SUPPORTED_COUNTRIES, getCitiesForCountry } from '@/lib/constants';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';

export default function RegisterScreen() {
  const { colors } = useTheme();
  const { signUp, signInWithGoogle } = useAuth();
  const { t, language } = useTranslation();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('DE');
  const [city, setCity] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const countryOptions = useMemo(() => {
    const labelKey = `label_${language}` as keyof typeof SUPPORTED_COUNTRIES[number];
    return SUPPORTED_COUNTRIES
      .map((c) => ({
        label: (c as any)[labelKey] || c.label_en,
        value: c.code,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, language, { sensitivity: 'base' }));
  }, [language]);

  const cityOptions = useMemo(() => {
    return [...getCitiesForCountry(country)]
      .sort((a, b) => a.localeCompare(b, language, { sensitivity: 'base' }))
      .map((c) => ({ label: c, value: c }));
  }, [country, language]);

  function validate(): string | null {
    if (!fullName || !email || !password || !confirmPassword) {
      return t('auth.register.fillAllFields') || 'Please fill in all required fields';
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
    if (!acceptTerms) {
      return t('auth.register.acceptTerms') || 'You must accept the terms and conditions';
    }
    return null;
  }

  async function handleRegister() {
    setError('');
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setLoading(true);
    const result = await signUp(email.trim(), password, fullName.trim(), city || undefined, country || undefined);
    if (result.error) {
      setError(result.error);
    } else {
      setSuccess(true);
    }
    setLoading(false);
  }

  async function handleGoogleRegister() {
    const result = await signInWithGoogle();
    if (result.error) {
      Alert.alert(t('common.error') || 'Error', result.error);
    }
  }

  if (success) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
        <View style={styles.successContainer}>
          <Ionicons name="mail-outline" size={64} color={colors.primary} />
          <Text style={[styles.successTitle, { color: colors.text }]}>
            {t('auth.register.checkEmail') || 'Check your email'}
          </Text>
          <Text style={[styles.successText, { color: colors.textSecondary }]}>
            {t('auth.register.confirmationSent') || 'We sent you a confirmation link. Please verify your email.'}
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
            <Image source={require('@/assets/images/icon.png')} style={styles.logoIcon} />
            <Text style={[styles.logo, { color: colors.primary }]}>Nativo</Text>
            <Text style={[styles.title, { color: colors.text }]}>{t('auth.register.title') || 'Create Account'}</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {t('auth.register.subtitle') || 'Join our community'}
            </Text>
          </View>

          {error ? (
            <View style={[styles.errorBox, { backgroundColor: colors.errorBg }]}>
              <Ionicons name="alert-circle" size={18} color={colors.error} />
              <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
            </View>
          ) : null}

          <Input
            label={t('auth.register.fullName') || 'Full Name'}
            placeholder="Ivan Petrenko"
            icon="person-outline"
            value={fullName}
            onChangeText={setFullName}
            autoComplete="name"
            required
          />

          <Input
            label={t('auth.register.email') || 'Email'}
            placeholder="email@example.com"
            icon="mail-outline"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            required
          />

          <Select
            label={t('common.country') || 'Country'}
            placeholder={t('auth.register.selectCountry') || 'Select country...'}
            options={countryOptions}
            value={country}
            onChange={(val) => { setCountry(val); setCity(''); }}
          />

          <Select
            label={t('auth.register.city') || 'City'}
            placeholder={t('auth.register.selectCity') || 'Select city...'}
            options={cityOptions}
            value={city}
            onChange={setCity}
            searchable
          />

          <Input
            label={t('auth.register.password') || 'Password'}
            placeholder="••••••••"
            icon="lock-closed-outline"
            value={password}
            onChangeText={setPassword}
            isPassword
            helper={t('auth.register.passwordHint') || 'Min 8 chars, uppercase, lowercase, number'}
            required
          />

          <Input
            label={t('auth.register.confirmPassword') || 'Confirm Password'}
            placeholder="••••••••"
            icon="lock-closed-outline"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            isPassword
            required
          />

          <TouchableOpacity
            style={styles.termsRow}
            onPress={() => setAcceptTerms(!acceptTerms)}
            activeOpacity={0.7}
          >
            <View style={[styles.checkbox, { borderColor: colors.border }, acceptTerms && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
              {acceptTerms && <Ionicons name="checkmark" size={14} color="#fff" />}
            </View>
            <Text style={[styles.termsText, { color: colors.textSecondary }]}>
              {t('auth.register.agreeToTerms') || 'I agree to the'}{' '}
              <Text style={[styles.termsLink, { color: colors.primary }]} onPress={() => router.push('/legal/terms')}>
                {t('auth.register.terms') || 'Terms of Service'}
              </Text>
              {' '}{t('common.and') || 'and'}{' '}
              <Text style={[styles.termsLink, { color: colors.primary }]} onPress={() => router.push('/legal/privacy')}>
                {t('auth.register.privacy') || 'Privacy Policy'}
              </Text>
            </Text>
          </TouchableOpacity>

          <Button
            title={t('auth.register.submit') || 'Create Account'}
            onPress={handleRegister}
            loading={loading}
            fullWidth
            size="lg"
          />

          <View style={styles.divider}>
            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            <Text style={[styles.dividerText, { color: colors.textMuted }]}>{t('auth.login.or') || 'or'}</Text>
            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
          </View>

          <TouchableOpacity
            style={[styles.googleBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}
            onPress={handleGoogleRegister}
            activeOpacity={0.7}
          >
            <Ionicons name="logo-google" size={20} color={colors.text} />
            <Text style={[styles.googleText, { color: colors.text }]}>
              {t('auth.login.google') || 'Continue with Google'}
            </Text>
          </TouchableOpacity>

          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: colors.textSecondary }]}>
              {t('auth.register.hasAccount') || 'Already have an account?'}{' '}
            </Text>
            <Link href="/(auth)/login" asChild>
              <TouchableOpacity>
                <Text style={[styles.footerLink, { color: colors.primary }]}>{t('auth.login.title') || 'Sign In'}</Text>
              </TouchableOpacity>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: { padding: 24, paddingTop: 20 },
  header: { alignItems: 'center', marginBottom: 24 },
  logoIcon: { width: 64, height: 64, borderRadius: 16, marginBottom: 12 },
  logo: { fontSize: 28, fontWeight: '800', marginBottom: 12 },
  title: { fontSize: 26, fontWeight: '800' },
  subtitle: { fontSize: 15, marginTop: 6 },
  errorBox: {
    flexDirection: 'row', alignItems: 'center',
    padding: 12, borderRadius: borderRadius.lg, marginBottom: 16,
  },
  errorText: { fontSize: 14, marginLeft: 8, flex: 1 },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 20 },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { marginHorizontal: 12, fontSize: 14 },
  googleBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderRadius: borderRadius.lg,
    paddingVertical: 14,
  },
  googleText: { fontSize: 16, fontWeight: '600', marginLeft: 10 },
  termsRow: {
    flexDirection: 'row', alignItems: 'flex-start', marginBottom: 20, paddingRight: 8,
  },
  checkbox: {
    width: 22, height: 22, borderRadius: 6, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center', marginRight: 10, marginTop: 1,
  },
  termsText: { fontSize: 14, flex: 1, lineHeight: 20 },
  termsLink: { fontWeight: '600' },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 24, marginBottom: 32 },
  footerText: { fontSize: 15 },
  footerLink: { fontSize: 15, fontWeight: '700' },
  successContainer: {
    flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32,
  },
  successTitle: { fontSize: 24, fontWeight: '800', marginTop: 16 },
  successText: {
    fontSize: 15, textAlign: 'center', marginTop: 8, lineHeight: 22,
  },
});
