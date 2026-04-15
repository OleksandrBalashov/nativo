import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, KeyboardAvoidingView,
  Platform, Alert, Switch, TouchableOpacity,
} from 'react-native';
import { Stack, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { GERMAN_CITIES } from '@/lib/constants';
import { pickImage, uploadImage } from '@/lib/storage';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';

export default function EditProfileScreen() {
  const { colors } = useTheme();
  const { user, refreshProfile } = useAuth();
  const { t } = useTranslation();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [city, setCity] = useState(user?.city || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || '');
  const [notifEmail, setNotifEmail] = useState(user?.notifications_email ?? true);
  const [notifPush, setNotifPush] = useState(user?.notifications_push ?? true);
  const [notifTelegram, setNotifTelegram] = useState((user as any)?.notifications_telegram ?? false);
  const [telegramUsername, setTelegramUsername] = useState((user as any)?.telegram_username || '');
  const [loading, setLoading] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const cityOptions = GERMAN_CITIES.map((c) => ({ label: c, value: c }));

  async function handleChangeAvatar() {
    if (!user) return;
    const uri = await pickImage({ allowsEditing: true, aspect: [1, 1] });
    if (!uri) return;

    const result = await uploadImage(uri, 'avatars', user.id);
    if (result.url) {
      setAvatarUrl(result.url);
    }
  }

  async function handleSave() {
    if (!user) return;
    // Validate password if provided
    if (newPassword.trim()) {
      if (newPassword.length < 8) {
        Alert.alert(t('common.error') || 'Error', t('profile.passwordMinLength') || 'Password must be at least 8 characters');
        return;
      }
      if (newPassword !== confirmPassword) {
        Alert.alert(t('common.error') || 'Error', t('profile.passwordMismatch') || 'Passwords do not match');
        return;
      }
    }
    setLoading(true);
    const { error } = await supabase
      .from('users')
      .update({
        full_name: fullName.trim() || null,
        phone: phone.trim() || null,
        city: city || null,
        avatar_url: avatarUrl || null,
        notifications_email: notifEmail,
        notifications_push: notifPush,
        notifications_telegram: notifTelegram,
        telegram_username: telegramUsername.trim().replace(/^@/, '') || null,
      })
      .eq('id', user.id);

    if (error) {
      Alert.alert('Error', error.message);
    } else {
      await refreshProfile();
      if (newPassword.trim()) {
        const { error: pwError } = await supabase.auth.updateUser({ password: newPassword });
        if (pwError) {
          Alert.alert(t('common.error') || 'Error', pwError.message);
          setLoading(false);
          return;
        }
        setNewPassword('');
        setConfirmPassword('');
      }
      Alert.alert(
        t('profile.saved') || 'Saved',
        t('profile.profileUpdated') || 'Profile updated successfully',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    }
    setLoading(false);
  }

  if (!user) return null;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: true, title: t('profile.editProfile') || 'Edit Profile', headerBackTitle: t('common.back') || 'Back', headerLeft: () => (<TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>) }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView keyboardDismissMode="on-drag" contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* Avatar */}
          <TouchableOpacity style={styles.avatarSection} onPress={handleChangeAvatar}>
            <Avatar uri={avatarUrl} name={fullName || 'U'} size={80} />
            <Text style={[styles.changeAvatar, { color: colors.primary }]}>{t('profile.changePhoto') || 'Change Photo'}</Text>
          </TouchableOpacity>

          <Input
            label={t('profile.fullName') || 'Full Name'}
            value={fullName}
            onChangeText={setFullName}
            icon="person-outline"
          />

          <Input
            label={t('profile.phone') || 'Phone'}
            value={phone}
            onChangeText={setPhone}
            icon="call-outline"
            keyboardType="phone-pad"
          />

          <Select
            label={t('profile.city') || 'City'}
            options={cityOptions}
            value={city}
            onChange={setCity}
            placeholder={t('profile.selectCity') || 'Select city'}
          />

          {/* Notification settings */}
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('profile.notificationSettings') || 'Notifications'}</Text>

          <View style={[styles.switchRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.switchLabel, { color: colors.text }]}>{t('profile.emailNotifications') || 'Email Notifications'}</Text>
            </View>
            <Switch value={notifEmail} onValueChange={setNotifEmail} trackColor={{ true: colors.primary }} />
          </View>

          <View style={[styles.switchRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.switchLabel, { color: colors.text }]}>{t('profile.pushNotifications') || 'Push Notifications'}</Text>
            </View>
            <Switch value={notifPush} onValueChange={setNotifPush} trackColor={{ true: colors.primary }} />
          </View>

          <View style={[styles.switchRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.switchLabel, { color: colors.text }]}>{t('profile.telegramNotifications') || 'Telegram Notifications'}</Text>
            </View>
            <Switch value={notifTelegram} onValueChange={setNotifTelegram} trackColor={{ true: colors.primary }} />
          </View>

          {notifTelegram && (
            <Input
              label={t('profile.telegramUsername') || 'Telegram Username'}
              value={telegramUsername}
              onChangeText={setTelegramUsername}
              icon="paper-plane-outline"
              placeholder="@username"
              autoCapitalize="none"
            />
          )}

          {/* Change Password */}
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('profile.changePassword') || 'Change Password'}</Text>
          <Input
            label={t('profile.newPassword') || 'New Password'}
            value={newPassword}
            onChangeText={setNewPassword}
            icon="lock-closed-outline"
            secureTextEntry
            placeholder={t('auth.register.passwordPlaceholder') || 'At least 8 characters'}
          />
          <Input
            label={t('profile.confirmNewPassword') || 'Confirm Password'}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            icon="lock-closed-outline"
            secureTextEntry
            placeholder={t('auth.register.confirmPlaceholder') || 'Repeat password'}
          />

          <Button
            title={t('common.save') || 'Save'}
            onPress={handleSave}
            loading={loading}
            fullWidth
            size="lg"
            style={{ marginTop: 24 }}
          />

          <View style={{ height: 32 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: 16 },
  avatarSection: { alignItems: 'center', marginBottom: 24 },
  changeAvatar: { fontSize: 14, fontWeight: '600', marginTop: 8 },
  sectionTitle: {
    fontSize: 16, fontWeight: '700', marginTop: 16, marginBottom: 12,
  },
  switchRow: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: borderRadius.lg,
    padding: 14, marginBottom: 8,
    borderWidth: 1,
  },
  switchLabel: { fontSize: 15, fontWeight: '500' },
});
