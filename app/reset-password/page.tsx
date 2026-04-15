'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { AlertTriangle, Check, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useTranslation } from '@/lib/i18n'

export default function ResetPasswordPage() {
  const router = useRouter()
  const supabase = createClient()
  const { t } = useTranslation()

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [hasSession, setHasSession] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function init() {
      // 1. Try to extract tokens from the URL hash (implicit flow from Supabase email link)
      const hash = typeof window !== 'undefined' ? window.location.hash.slice(1) : ''
      const params = new URLSearchParams(hash)
      const accessToken = params.get('access_token')
      const refreshToken = params.get('refresh_token')
      const type = params.get('type')

      if (accessToken && (type === 'recovery' || type === 'signup')) {
        // Explicitly set the session from the URL tokens — no race condition
        const { data, error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken || '',
        })
        setHasSession(!error && !!data.session)
        setLoading(false)
        return
      }

      // 2. No hash tokens — check for an existing session (e.g. user navigated back)
      const { data: { session } } = await supabase.auth.getSession()
      setHasSession(!!session)
      setLoading(false)
    }

    init()

    // Also listen for PASSWORD_RECOVERY in case Supabase processes the hash
    // before our effect runs (very fast navigations)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setHasSession(true)
        setLoading(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (password.length < 8) {
      setError(t('auth.resetPassword.passwordMinLength'))
      return
    }

    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      setError(t('auth.resetPassword.passwordRequirements'))
      return
    }

    if (password !== confirmPassword) {
      setError(t('auth.resetPassword.passwordMismatch'))
      return
    }

    setSaving(true)

    try {
      const { error } = await supabase.auth.updateUser({ password })

      if (error) throw error

      // Sign out after password change to force re-login
      await supabase.auth.signOut()

      setSuccess(true)
      setTimeout(() => {
        router.push('/login')
      }, 3000)
    } catch (err: any) {
      setError(err.message || t('auth.resetPassword.errorDefault'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen  flex items-center justify-center">
        <Loader2 size={32} className="animate-spin text-[#6c8aff]" />
      </div>
    )
  }

  if (!hasSession) {
    return (
      <div className="min-h-screen  flex items-center justify-center py-12 px-4">
        <div className="w-full max-w-md bg-white/88 backdrop-blur-2xl border border-white/70 rounded-2xl overflow-hidden shadow-lg transition-all duration-300">
          <div className="text-center px-6 pt-8 pb-4">
            <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertTriangle size={32} className="text-red-500" />
            </div>
            <h1 className="text-2xl font-semibold text-[#111827]">{t('auth.resetPassword.linkInvalid')}</h1>
            <p className="text-gray-500 mt-2">
              {t('auth.resetPassword.linkExpired')}
            </p>
          </div>

          <div className="px-6 pb-8 space-y-4">
            <Link href="/forgot-password">
              <Button className="w-full rounded-2xl transition-all duration-300">
                {t('auth.resetPassword.requestNew')}
              </Button>
            </Link>

            <Link href="/login">
              <Button variant="outline" className="w-full rounded-2xl transition-all duration-300">
                {t('auth.forgotPassword.backToLogin')}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (success) {
    return (
      <div className="min-h-screen  flex items-center justify-center py-12 px-4">
        <div className="w-full max-w-md bg-white/88 backdrop-blur-2xl border border-white/70 rounded-2xl overflow-hidden shadow-lg transition-all duration-300">
          <div className="text-center px-6 py-8">
            <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <Check size={32} className="text-green-600" />
            </div>
            <h1 className="text-2xl font-semibold text-[#111827]">{t('auth.resetPassword.success')}</h1>
            <p className="text-gray-500 mt-2">
              {t('auth.resetPassword.redirecting')}
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen  flex items-center justify-center py-12 px-4">
      <div className="w-full max-w-md bg-white/88 backdrop-blur-2xl border border-white/70 rounded-2xl overflow-hidden shadow-lg transition-all duration-300">
        <div className="text-center px-6 pt-8 pb-4">
          <h1 className="text-2xl font-semibold text-[#111827]">{t('auth.resetPassword.title')}</h1>
          <p className="text-gray-500 mt-1">
            {t('auth.resetPassword.subtitle')}
          </p>
        </div>

        <div className="px-6 pb-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div role="alert" className="p-3 bg-red-50 text-red-600 rounded-2xl text-sm transition-all duration-300">
                {error}
              </div>
            )}

            <Input
              label={t('auth.resetPassword.newPassword')}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('auth.register.passwordPlaceholder')}
              required
            />

            <Input
              label={t('auth.resetPassword.confirmPassword')}
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={t('auth.register.confirmPlaceholder')}
              required
            />

            <Button type="submit" className="w-full rounded-2xl transition-all duration-300" isLoading={saving}>
              {t('auth.resetPassword.submit')}
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
