import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { Button } from '@/components/ui/Button';

export default function VerifyEmailScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [checking, setChecking] = useState(true);
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    async function checkAuthState() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user?.email_confirmed_at) {
          setVerified(true);
        }
      } catch {
        // Ignore errors — user will see the default verified page
      }
      setChecking(false);
    }

    checkAuthState();

    // Listen for auth state changes (e.g. email confirmed via deep link)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
          if (session?.user?.email_confirmed_at) {
            setVerified(true);
            setChecking(false);
          }
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  if (checking) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            {t('common.loading') || 'Loading...'}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (verified) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
        <View style={styles.centerContainer}>
          <View style={[styles.iconCircle, { backgroundColor: colors.infoBg }]}>
            <Ionicons name="checkmark-circle" size={72} color={colors.success} />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>
            {t('auth.verifyEmail.verified') || 'Email Verified'}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {t('auth.verifyEmail.verifiedText') || 'Your email has been successfully verified. You can now sign in to your account.'}
          </Text>
          <Button
            title={t('auth.verifyEmail.continue') || 'Continue to Login'}
            onPress={() => router.replace('/(auth)/login')}
            variant="primary"
            size="lg"
            fullWidth
            style={{ marginTop: 32 }}
          />
        </View>
      </SafeAreaView>
    );
  }

  // Default state: user navigated here directly or email not yet confirmed
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.centerContainer}>
        <View style={[styles.iconCircle, { backgroundColor: colors.infoBg }]}>
          <Ionicons name="mail-outline" size={72} color={colors.primary} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>
          {t('auth.verifyEmail.title') || 'Verify Your Email'}
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {t('auth.verifyEmail.subtitle') || 'We sent a verification link to your email address. Please check your inbox and click the link to verify your account.'}
        </Text>

        <View style={[styles.infoBox, { backgroundColor: colors.infoBg }]}>
          <Ionicons name="information-circle-outline" size={20} color={colors.info} />
          <Text style={[styles.infoText, { color: colors.info }]}>
            {t('auth.verifyEmail.checkSpam') || "Don't see the email? Check your spam folder."}
          </Text>
        </View>

        <Button
          title={t('auth.login.title') || 'Go to Login'}
          onPress={() => router.replace('/(auth)/login')}
          variant="primary"
          size="lg"
          fullWidth
          style={{ marginTop: 24 }}
        />

        <Button
          title={t('common.back') || 'Back'}
          onPress={() => router.back()}
          variant="ghost"
          style={{ marginTop: 12 }}
          fullWidth
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  centerContainer: {
    flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32,
  },
  loadingText: {
    fontSize: 15, marginTop: 12,
  },
  iconCircle: {
    width: 96, height: 96, borderRadius: 48,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 8,
  },
  title: { fontSize: 24, fontWeight: '800', marginTop: 16 },
  subtitle: {
    fontSize: 15, textAlign: 'center', marginTop: 8, lineHeight: 22,
  },
  infoBox: {
    flexDirection: 'row', alignItems: 'center',
    padding: 12, borderRadius: borderRadius.lg, marginTop: 24, width: '100%',
  },
  infoText: {
    fontSize: 14, marginLeft: 8, flex: 1, lineHeight: 20,
  },
});
