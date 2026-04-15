'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { AvatarUpload } from '@/components/ui/image-upload'
import { PushNotificationSettings } from '@/components/PushNotificationSettings'
import { isSoundEnabled, setSoundEnabled, playMessageSound } from '@/lib/sounds'
import { useTranslation } from '@/lib/i18n'
import { getCitiesForCountry, SUPPORTED_COUNTRIES } from '@/types'
import type { Language } from '@/types'
import type { User } from '@/types/database'
import { ProfileFormSkeleton } from '@/components/ui/skeleton'
import { User as UserIcon, ShieldCheck, Gift, Star, Trophy, Wallet, Lock, Check, Loader2 } from 'lucide-react'

export default function ProfilePage() {
  const router = useRouter()
  const supabase = createClient()
  const { t, language, setLanguage } = useTranslation()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [authUser, setAuthUser] = useState<any>(null)
  const [providerProfile, setProviderProfile] = useState<any>(null)
  const [credits, setCredits] = useState<{ balance: number; total_earned: number } | null>(null)
  const [passwordForm, setPasswordForm] = useState({ newPassword: '', confirmPassword: '' })
  const [changingPassword, setChangingPassword] = useState(false)
  const [passwordMsg, setPasswordMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [profileLoaded, setProfileLoaded] = useState(false)

  const [formData, setFormData] = useState({
    full_name: '',
    phone: '',
    country: 'DE',
    city: '',
    is_provider: false,
    notifications_email: true,
    notifications_telegram: false,
    telegram_username: '',
    notifications_sound: true,
  })

  const saveTimerRef = useRef<ReturnType<typeof setTimeout>>()
  const savedTimerRef = useRef<ReturnType<typeof setTimeout>>()

  // --- Auto-save ---
  const saveField = useCallback(async (updates: Record<string, unknown>) => {
    setSaving(true)
    try {
      const res = await fetch('/api/users/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      })
      if (res.ok) {
        clearTimeout(savedTimerRef.current)
        setSaved(true)
        savedTimerRef.current = setTimeout(() => setSaved(false), 2000)
      }
    } catch (e) {
      console.error('Auto-save error:', e)
    } finally {
      setSaving(false)
    }
  }, [])

  // Debounced save for text inputs
  const debouncedSave = useCallback((updates: Record<string, unknown>) => {
    clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => saveField(updates), 800)
  }, [saveField])

  // Persist to DB when header LanguageSwitcher changes
  useEffect(() => {
    if (!profileLoaded) return
    saveField({ language })
  }, [language]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadProfile()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function loadProfile() {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser()
      if (!authUser) { router.push('/login'); return }
      setAuthUser(authUser)

      const { data: profileData } = await supabase
        .from('users')
        .select('*')
        .eq('id', authUser.id)
        .single()

      const { data: providerData } = await supabase
        .from('providers')
        .select('id, title, is_verified, is_active')
        .eq('user_id', authUser.id)
        .maybeSingle()

      const profile = profileData as any
      if (profile) {
        setUser(profile)
        const dbLanguage = (profile.language || 'uk') as Language
        setFormData({
          full_name: profile.full_name || '',
          phone: profile.phone || '',
          country: profile.country || 'DE',
          city: profile.city || '',
          is_provider: profile.is_provider ?? false,
          notifications_email: profile.notifications_email ?? true,
          notifications_telegram: profile.notifications_telegram ?? false,
          telegram_username: profile.telegram_username || '',
          notifications_sound: isSoundEnabled(),
        })
        // Sync header language to match user's DB preference
        if (dbLanguage !== language) setLanguage(dbLanguage)
      }
      setProviderProfile(providerData || null)

      try {
        const creditsRes = await fetch('/api/referrals')
        if (creditsRes.ok) {
          const creditsData = await creditsRes.json()
          if (creditsData.credits && (creditsData.credits.balance > 0 || creditsData.credits.total_earned > 0)) {
            setCredits(creditsData.credits)
          }
        }
      } catch {}
    } catch (error) {
      console.error('Error loading profile:', error)
    } finally {
      setLoading(false)
      setProfileLoaded(true)
    }
  }

  // --- Field change handlers ---
  function handleTextField(field: string, value: string) {
    setFormData(prev => ({ ...prev, [field]: value }))
    debouncedSave({ [field]: value })
  }

  function handleCountryChange(value: string) {
    setFormData(prev => ({ ...prev, country: value, city: '' }))
    saveField({ country: value, city: '' })
  }

  function handleCityChange(value: string) {
    setFormData(prev => ({ ...prev, city: value }))
    saveField({ city: value })
  }

  function handleCheckbox(field: string, checked: boolean) {
    setFormData(prev => ({ ...prev, [field]: checked }))
    saveField({ [field]: checked })
  }

  async function handleAvatarUpload(url: string) {
    try {
      const res = await fetch('/api/users/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatar_url: url }),
      })
      if (!res.ok) {
        if (res.status === 401) { window.location.href = '/login'; return }
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'Failed to update avatar')
      }
      setUser((prev) => prev ? { ...prev, avatar_url: url } : null)
    } catch (error) {
      console.error('Error updating avatar:', error)
      alert(t('profile.avatarError'))
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault()
    setPasswordMsg(null)
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordMsg({ type: 'error', text: t('profile.passwordMismatch') })
      return
    }
    if (passwordForm.newPassword.length < 8) {
      setPasswordMsg({ type: 'error', text: t('profile.passwordMinLength') })
      return
    }
    setChangingPassword(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: passwordForm.newPassword })
      if (error) throw error
      setPasswordMsg({ type: 'success', text: t('profile.passwordChanged') })
      setPasswordForm({ newPassword: '', confirmPassword: '' })
    } catch {
      setPasswordMsg({ type: 'error', text: t('profile.passwordChangedError') })
    } finally {
      setChangingPassword(false)
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  if (loading) {
    return <ProfileFormSkeleton />
  }

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            <UserIcon size={16} className="mr-2" />
            {t('profile.user')}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{user?.full_name || t('profile.user')}</h1>
          <p className="text-gray-500 mt-2 text-lg">{authUser?.email}</p>
        </div>
      </div>

      {/* Main Content */}
      <div className="bg-[#f8fafc] min-h-[50vh]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="max-w-2xl mx-auto">
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 mb-6">
              <div className="flex items-center gap-4 mb-6">
                <AvatarUpload
                  userId={authUser?.id || ''}
                  currentAvatar={user?.avatar_url}
                  onUpload={handleAvatarUpload}
                  size="lg"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-semibold text-[#111827]">{user?.full_name || t('profile.user')}</h2>
                    <span
                      className={`px-2.5 py-1 rounded-xl text-xs font-semibold ${
                        user?.is_provider || providerProfile
                          ? 'bg-[#6c8aff]/10 text-[#5b7eff]'
                          : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {user?.is_provider || providerProfile ? t('profile.roleProvider') : t('profile.roleClient')}
                    </span>
                  </div>
                  <p className="text-gray-500">{authUser?.email}</p>
                  {(user?.is_provider || providerProfile) && providerProfile?.title && (
                    <p className="text-xs text-gray-500 mt-1">{providerProfile.title}</p>
                  )}
                </div>
              </div>

              {/* Auto-save status indicator */}
              <div className="flex items-center justify-end h-5 mb-3">
                {saving && (
                  <span className="text-xs text-gray-400 flex items-center gap-1">
                    <Loader2 size={11} className="animate-spin" />
                    {t('common.saving') || 'Saving…'}
                  </span>
                )}
                {!saving && saved && (
                  <span className="text-xs text-emerald-500 flex items-center gap-1">
                    <Check size={11} />
                    {t('common.saved') || 'Saved'}
                  </span>
                )}
              </div>

              <div className="space-y-4">
                <Input
                  label={t('profile.fullName')}
                  value={formData.full_name}
                  onChange={(e) => handleTextField('full_name', e.target.value)}
                  placeholder={t('profile.namePlaceholder')}
                />

                <Input
                  label={t('profile.phone')}
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => handleTextField('phone', e.target.value)}
                  placeholder="+49 XXX XXXXXXX"
                />

                <Select
                  label={t('profile.country') || t('common.country') || 'Country'}
                  value={formData.country}
                  onChange={(e) => handleCountryChange(e.target.value)}
                  options={SUPPORTED_COUNTRIES.map((c) => ({
                    value: c.code,
                    label: (c[`label_${language}` as keyof typeof c] as string) || c.label_en,
                  }))}
                />

                <Select
                  label={t('profile.city')}
                  value={formData.city}
                  onChange={(e) => handleCityChange(e.target.value)}
                  options={getCitiesForCountry(formData.country).map((city) => ({ value: city, label: city }))}
                  placeholder={t('profile.selectCity')}
                />

                <div className="border-t border-white/50 pt-4 mt-2">
                  <h3 className="font-medium text-[#111827] mb-3">{t('profile.status')}</h3>
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.is_provider}
                      onChange={(e) => {
                        setFormData(prev => ({ ...prev, is_provider: e.target.checked }))
                        // is_provider is not in the API — this is a local-only toggle
                      }}
                      className="w-5 h-5 rounded border-gray-300 bg-white"
                    />
                    <span className="text-gray-600">{t('profile.iAmProvider')}</span>
                  </label>
                  {formData.is_provider && !providerProfile && (
                    <p className="text-xs text-gray-500 mt-2">
                      {t('profile.providerHint')}
                    </p>
                  )}
                </div>

                <div className="border-t border-white/50 pt-4 mt-6">
                  <h3 className="font-medium text-[#111827] mb-4">{t('profile.notificationsTitle')}</h3>

                  <label className="flex items-center gap-3 mb-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.notifications_email}
                      onChange={(e) => handleCheckbox('notifications_email', e.target.checked)}
                      className="w-5 h-5 rounded border-gray-300 bg-white"
                    />
                    <span className="text-gray-600">{t('profile.emailNotifications')}</span>
                  </label>

                  <label className="flex items-center gap-3 mb-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.notifications_telegram}
                      onChange={(e) => handleCheckbox('notifications_telegram', e.target.checked)}
                      className="w-5 h-5 rounded border-gray-300 bg-white"
                    />
                    <span className="text-gray-600">{t('profile.telegramNotifications')}</span>
                  </label>

                  <div className="flex items-center gap-3 mb-3">
                    <label className="flex items-center gap-3 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={formData.notifications_sound}
                        onChange={(e) => {
                          setFormData(prev => ({ ...prev, notifications_sound: e.target.checked }))
                          setSoundEnabled(e.target.checked)
                        }}
                        className="w-5 h-5 rounded border-gray-300 bg-white"
                      />
                      <span className="text-gray-600">{t('profile.soundNotifications')}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => playMessageSound()}
                      className="text-sm text-[#5b7eff] hover:text-[#6c8aff]"
                    >
                      {t('profile.soundTest')}
                    </button>
                  </div>

                  {formData.notifications_telegram && (
                    <Input
                      label="Telegram username"
                      value={formData.telegram_username}
                      onChange={(e) => handleTextField('telegram_username', e.target.value)}
                      placeholder="@username"
                      className="mt-2"
                    />
                  )}

                  {/* Push Notifications */}
                  <div className="mt-4">
                    <PushNotificationSettings />
                  </div>
                </div>
              </div>

              <div className="border-t border-white/50 pt-4 mt-6">
                <h3 className="font-medium text-[#111827] mb-3">{t('profile.providerProfile')}</h3>
                {user?.is_provider || providerProfile ? (
                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="text-sm text-gray-500">
                        {providerProfile?.is_verified ? t('profile.verified') : t('profile.providerActive')}
                      </div>
                      <div className="flex gap-2">
                        <a
                          href="/provider/edit"
                          className="inline-flex items-center justify-center rounded-xl bg-[#6c8aff] px-4 py-2 text-sm font-medium text-white hover:bg-[#5b7eff] transition-colors"
                        >
                          {t('profile.edit')}
                        </a>
                        {providerProfile?.id && (
                          <a
                            href={`/providers/${providerProfile.id}`}
                            className="inline-flex items-center justify-center rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors"
                          >
                            {t('profile.view')}
                          </a>
                        )}
                      </div>
                    </div>
                    {!providerProfile?.is_verified && (
                      <div className="flex items-center justify-between bg-amber-500/10 rounded-2xl p-3 border border-amber-500/15">
                        <div className="flex items-center gap-2 text-sm text-amber-400">
                          <ShieldCheck size={20} />
                          <span>{t('profile.verifyHint')}</span>
                        </div>
                        <a
                          href="/provider/verification"
                          className="text-sm font-medium text-[#5b7eff] hover:text-[#6c8aff] whitespace-nowrap ml-2"
                        >
                          {t('profile.verify')} →
                        </a>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="text-sm text-gray-500">
                      {t('profile.noProvider')}
                    </div>
                    <a
                      href="/become-provider"
                      className="inline-flex items-center justify-center rounded-xl bg-[#6c8aff] px-4 py-2 text-sm font-medium text-white hover:bg-[#5b7eff] transition-colors"
                    >
                      {t('profile.becomeProvider')}
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Change Password */}
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 mb-6">
              <div className="flex items-center gap-2 mb-4">
                <Lock size={18} className="text-gray-400" />
                <h3 className="font-medium text-[#111827]">{t('profile.changePassword')}</h3>
              </div>
              <form onSubmit={handleChangePassword} className="space-y-4">
                <Input
                  label={t('profile.newPassword')}
                  type="password"
                  value={passwordForm.newPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                  placeholder="••••••••"
                />
                <Input
                  label={t('profile.confirmNewPassword')}
                  type="password"
                  value={passwordForm.confirmPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                  placeholder="••••••••"
                />
                {passwordMsg && (
                  <p className={`text-sm ${passwordMsg.type === 'success' ? 'text-emerald-600' : 'text-red-500'}`}>
                    {passwordMsg.text}
                  </p>
                )}
                <Button type="submit" isLoading={changingPassword} variant="outline" className="rounded-xl">
                  {t('profile.changePassword')}
                </Button>
              </form>
            </div>

            {/* Moi zayavky */}
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 mb-6 hover:bg-white/88 hover:border-white/80 hover:shadow-glass-hover hover:-translate-y-1 transition-all duration-500">
              <h2 className="font-semibold text-[#111827] mb-4">{t('profile.myRequests')}</h2>
              <Button variant="outline" onClick={() => router.push('/my-requests')} className="w-full rounded-xl">
                {t('profile.viewMyRequests')}
              </Button>
            </div>

            {/* Moi vidguky (My Responses) - only for providers */}
            {user?.is_provider && (
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 mb-6 hover:bg-white/88 hover:border-white/80 hover:shadow-glass-hover hover:-translate-y-1 transition-all duration-500">
                <h2 className="font-semibold text-[#111827] mb-4">{t('profile.myResponses')}</h2>
                <Button variant="outline" onClick={() => router.push('/my-responses')} className="w-full rounded-xl">
                  {t('myResponses.title')}
                </Button>
              </div>
            )}

            {/* Obrani spetsialisty */}
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 mb-6 hover:bg-white/88 hover:border-white/80 hover:shadow-glass-hover hover:-translate-y-1 transition-all duration-500">
              <h2 className="font-semibold text-[#111827] mb-4">{t('profile.favoritesProviders')}</h2>
              <Button variant="outline" onClick={() => router.push('/favorites')} className="w-full rounded-xl">
                {t('profile.viewFavorites')}
              </Button>
            </div>

            {/* Staty spetsialistom */}
            {!user?.is_provider && (
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 mb-6 hover:bg-white/88 hover:border-white/80 hover:shadow-glass-hover hover:-translate-y-1 transition-all duration-500">
                <h2 className="font-semibold text-lg text-[#111827] mb-2">{t('profile.ctaTitle')}</h2>
                <p className="text-gray-500 mb-4">
                  {t('profile.ctaSubtitle')}
                </p>
                <Button
                  onClick={() => router.push('/become-provider')}
                  className="bg-[#6c8aff] text-white hover:bg-[#5b7eff] rounded-xl"
                >
                  {t('profile.becomeProvider')}
                </Button>
              </div>
            )}

            {/* Credit Balance */}
            {credits && credits.balance > 0 && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 mb-6 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Wallet size={20} className="text-emerald-600" />
                  <div>
                    <p className="text-sm font-medium text-emerald-800">{t('profile.creditBalance')}</p>
                    <p className="text-xs text-emerald-600">{t('profile.creditHint')}</p>
                  </div>
                </div>
                <span className="text-2xl font-bold text-emerald-700">{credits.balance}€</span>
              </div>
            )}

            {/* Referral & Loyalty */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              <button
                onClick={() => router.push('/referrals')}
                className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-4 text-center hover:border-[#6c8aff]/30 hover:shadow-md transition-all duration-300"
              >
                <Gift size={20} className="mx-auto mb-2 text-[#6c8aff]" />
                <p className="text-sm font-medium text-gray-900">{t('referral.title')}</p>
                <p className="text-xs text-gray-500 mt-0.5">15€ {t('referral.bonus')}</p>
              </button>
              <button
                onClick={() => router.push('/loyalty')}
                className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-4 text-center hover:border-amber-300 hover:shadow-md transition-all duration-300"
              >
                <Star size={20} className="mx-auto mb-2 text-amber-500" />
                <p className="text-sm font-medium text-gray-900">{t('loyalty.title')}</p>
                <p className="text-xs text-gray-500 mt-0.5">{t('loyalty.subtitle')}</p>
              </button>
            </div>

            {/* Provider Gamification */}
            {user?.is_provider && (
              <button
                onClick={() => router.push('/dashboard/gamification')}
                className="w-full bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-4 mb-6 flex items-center gap-3 hover:border-purple-300 hover:shadow-md transition-all duration-300"
              >
                <Trophy size={20} className="text-purple-500" />
                <div className="text-left">
                  <p className="text-sm font-medium text-gray-900">{t('gamification.level')}</p>
                  <p className="text-xs text-gray-500">{t('gamification.achievements')}</p>
                </div>
              </button>
            )}

            {/* Vykhid */}
            <Button variant="outline" onClick={handleLogout} className="w-full rounded-xl text-red-400 border-red-400/30 hover:bg-red-500/10">
              {t('profile.logout')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
