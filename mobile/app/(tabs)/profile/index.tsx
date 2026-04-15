import React from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { useTheme, ThemeMode } from '@/lib/theme-context';
import { colors as staticColors, borderRadius, shadows } from '@/lib/theme';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

type MenuItemProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  color?: string;
  badge?: string;
  themeColors?: typeof staticColors;
};

function MenuItem({ icon, label, onPress, color, badge, themeColors }: MenuItemProps) {
  const c = themeColors || staticColors;
  const textColor = color || c.text;
  return (
    <TouchableOpacity
      style={[styles.menuItem, { borderBottomColor: c.borderLight }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Ionicons name={icon} size={22} color={textColor} />
      <Text style={[styles.menuLabel, { color: textColor }]} numberOfLines={1}>
        {label}
      </Text>
      {badge && (
        <Badge label={badge} backgroundColor={c.primary} color="#fff" size="sm" />
      )}
      <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// Theme mode option for the Dark Mode picker
// ---------------------------------------------------------------------------
type ThemeModeOptionProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: ThemeMode;
  current: ThemeMode;
  onPress: (mode: ThemeMode) => void;
  themeColors: typeof staticColors;
};

function ThemeModeOption({ icon, label, value, current, onPress, themeColors }: ThemeModeOptionProps) {
  const isActive = value === current;
  return (
    <TouchableOpacity
      style={[
        themeModeStyles.option,
        {
          backgroundColor: isActive ? themeColors.primaryLight + '22' : 'transparent',
          borderColor: isActive ? themeColors.primary : themeColors.border,
        },
      ]}
      activeOpacity={0.7}
      onPress={() => onPress(value)}
    >
      <Ionicons
        name={icon}
        size={20}
        color={isActive ? themeColors.primary : themeColors.textMuted}
      />
      <Text
        style={[
          themeModeStyles.optionLabel,
          { color: isActive ? themeColors.primary : themeColors.text },
        ]}
        numberOfLines={2}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const { t } = useTranslation();
  const { colors, mode, setMode } = useTheme();

  async function handleLogout() {
    Alert.alert(
      t('profile.logout') || 'Logout',
      t('profile.logoutConfirm') || 'Are you sure you want to sign out?',
      [
        { text: t('common.cancel') || 'Cancel', style: 'cancel' },
        {
          text: t('profile.logout') || 'Logout',
          style: 'destructive',
          onPress: signOut,
        },
      ]
    );
  }

  if (!user) return null;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <ScrollView keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
        <View style={styles.screenHeader}>
          <Text style={[styles.screenTitle, { color: colors.text }]}>
            {t('profile.title') || 'My Profile'}
          </Text>
        </View>

        {/* Profile Card */}
        <View style={[styles.profileCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Avatar uri={user.avatar_url} name={user.full_name || 'User'} size={72} />
          <View style={styles.profileInfo}>
            <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
              {user.full_name || 'User'}
            </Text>
            <Text style={[styles.email, { color: colors.textSecondary }]} numberOfLines={1}>
              {user.email}
            </Text>
            <View style={styles.roleRow}>
              {user.is_provider && (
                <Badge label={t('profile.provider') || 'Provider'} backgroundColor={colors.successBg} color={colors.success} />
              )}
              {user.city && (
                <Badge label={user.city} icon="📍" backgroundColor={colors.borderLight} color={colors.textSecondary} style={{ marginLeft: 6 }} />
              )}
            </View>
          </View>
        </View>

        {/* Language */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{t('profile.language') || 'Language'}</Text>
          <LanguageSwitcher />
        </View>

        {/* Dark Mode */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{t('profile.appearance') || 'Appearance'}</Text>
        </View>
        <View style={themeModeStyles.row}>
          <ThemeModeOption
            icon="phone-portrait-outline"
            label={t('profile.themeSystem') || 'System'}
            value="system"
            current={mode}
            onPress={setMode}
            themeColors={colors}
          />
          <ThemeModeOption
            icon="sunny-outline"
            label={t('profile.themeLight') || 'Light'}
            value="light"
            current={mode}
            onPress={setMode}
            themeColors={colors}
          />
          <ThemeModeOption
            icon="moon-outline"
            label={t('profile.themeDark') || 'Dark'}
            value="dark"
            current={mode}
            onPress={setMode}
            themeColors={colors}
          />
        </View>

        {/* Menu */}
        <View style={[styles.menuGroup, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <MenuItem
            icon="create-outline"
            label={t('profile.editProfile') || 'Edit Profile'}
            onPress={() => router.push('/(tabs)/profile/edit')}
            themeColors={colors}
          />
          <MenuItem
            icon="document-text-outline"
            label={t('profile.myRequests') || 'My Requests'}
            onPress={() => router.push({ pathname: '/(tabs)/requests', params: { mine: 'true' } })}
            themeColors={colors}
          />
          <MenuItem
            icon="calendar-outline"
            label={t('profile.bookings') || 'Bookings'}
            onPress={() => router.push('/bookings')}
            themeColors={colors}
          />
          <MenuItem
            icon="heart-outline"
            label={t('profile.favorites') || 'Favorites'}
            onPress={() => router.push('/favorites')}
            themeColors={colors}
          />
          <MenuItem
            icon="notifications-outline"
            label={t('profile.notifications') || 'Notifications'}
            onPress={() => router.push('/notifications')}
            themeColors={colors}
          />
        </View>

        {user.is_provider ? (
          <View style={[styles.menuGroup, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <MenuItem
              icon="chatbubble-ellipses-outline"
              label={t('profile.myResponses') || 'My Responses'}
              onPress={() => router.push('/my-responses')}
              themeColors={colors}
            />
            <MenuItem
              icon="settings-outline"
              label={t('profile.editProvider') || 'Edit Provider Profile'}
              onPress={() => router.push('/provider/edit')}
              themeColors={colors}
            />
            <MenuItem
              icon="shield-checkmark-outline"
              label={t('profile.verification') || 'Verification'}
              onPress={() => router.push('/provider/verification')}
              themeColors={colors}
            />
            <MenuItem
              icon="trophy-outline"
              label={t('profile.gamification') || 'Achievements'}
              onPress={() => router.push('/dashboard/gamification')}
              themeColors={colors}
            />
            <MenuItem
              icon="gift-outline"
              label={t('profile.loyalty') || 'Loyalty Points'}
              onPress={() => router.push('/dashboard/loyalty')}
              themeColors={colors}
            />
            <MenuItem
              icon="cash-outline"
              label={t('profile.earnings') || 'Earnings'}
              onPress={() => router.push('/dashboard/earnings')}
              themeColors={colors}
            />
            <MenuItem
              icon="people-outline"
              label={t('profile.referrals') || 'Referrals'}
              onPress={() => router.push('/dashboard/referrals')}
              themeColors={colors}
            />
            <MenuItem
              icon="diamond-outline"
              label={t('profile.subscription') || 'Subscription'}
              onPress={() => router.push('/dashboard/subscription')}
              themeColors={colors}
            />
            <MenuItem
              icon="calendar-outline"
              label={t('profile.availability') || 'Availability'}
              onPress={() => router.push('/provider/availability')}
              themeColors={colors}
            />
            <MenuItem
              icon="calculator-outline"
              label={t('profile.calculator') || 'Price Calculator'}
              onPress={() => router.push('/provider/calculator')}
              themeColors={colors}
            />
            <MenuItem
              icon="logo-google"
              label={t('profile.googleReviews') || 'Google Reviews'}
              onPress={() => router.push('/provider/google-reviews')}
              themeColors={colors}
            />
          </View>
        ) : (
          <View style={[styles.menuGroup, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <MenuItem
              icon="briefcase-outline"
              label={t('profile.becomeProvider') || 'Become a Provider'}
              onPress={() => router.push('/become-provider')}
              color={colors.primary}
              themeColors={colors}
            />
          </View>
        )}

        {user.is_admin && (
          <View style={[styles.menuGroup, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <MenuItem
              icon="shield-outline"
              label={t('nav.admin') || 'Admin Panel'}
              onPress={() => router.push('/admin')}
              color={colors.primary}
              badge="Admin"
              themeColors={colors}
            />
          </View>
        )}

        <View style={[styles.menuGroup, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <MenuItem
            icon="newspaper-outline"
            label={t('blog.title') || 'Blog'}
            onPress={() => router.push('/blog')}
            themeColors={colors}
          />
          <MenuItem
            icon="help-circle-outline"
            label={t('profile.help') || 'Help & FAQ'}
            onPress={() => router.push('/help')}
            themeColors={colors}
          />
          <MenuItem
            icon="document-text-outline"
            label={t('profile.terms') || 'Terms of Service'}
            onPress={() => router.push('/legal/terms')}
            themeColors={colors}
          />
          <MenuItem
            icon="shield-outline"
            label={t('profile.privacy') || 'Privacy Policy'}
            onPress={() => router.push('/legal/privacy')}
            themeColors={colors}
          />
          <MenuItem
            icon="business-outline"
            label={t('profile.impressum') || 'Impressum'}
            onPress={() => router.push('/legal/impressum')}
            themeColors={colors}
          />
          <MenuItem
            icon="lock-closed-outline"
            label={t('legal.datenschutz.title') || 'Datenschutz'}
            onPress={() => router.push('/legal/datenschutz')}
            themeColors={colors}
          />
        </View>

        <View style={[styles.menuGroup, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <MenuItem
            icon="log-out-outline"
            label={t('profile.logout') || 'Logout'}
            onPress={handleLogout}
            color={colors.error}
            themeColors={colors}
          />
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: staticColors.background },
  screenHeader: {
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  screenTitle: {
    fontSize: 28,
    fontWeight: '800',
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: staticColors.surface,
    margin: 16,
    padding: 16,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: staticColors.borderLight,
  },
  profileInfo: { flex: 1, marginLeft: 16 },
  name: { fontSize: 20, fontWeight: '800', color: staticColors.text },
  email: { fontSize: 14, color: staticColors.textSecondary, marginTop: 2 },
  roleRow: { flexDirection: 'row', marginTop: 8, flexWrap: 'wrap' },
  section: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, marginBottom: 12,
  },
  sectionLabel: { fontSize: 15, fontWeight: '700', color: staticColors.textSecondary },
  menuGroup: {
    backgroundColor: staticColors.surface,
    marginHorizontal: 16,
    borderRadius: borderRadius.xl,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: staticColors.borderLight,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: staticColors.borderLight,
  },
  menuLabel: {
    flex: 1,
    fontSize: 16,
    marginLeft: 12,
    fontWeight: '500',
  },
});

const themeModeStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 16,
    gap: 10,
  },
  option: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 64,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: borderRadius.lg,
    borderWidth: 1.5,
    gap: 4,
  },
  optionLabel: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
});
