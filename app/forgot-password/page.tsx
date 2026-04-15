'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useTranslation } from '@/lib/i18n'

export default function ForgotPasswordPage() {
  const { t } = useTranslation()
  const searchParams = useSearchParams()
  const isOAuthConflict = searchParams.get('reason') === 'oauth_conflict'

  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSending(true)
    setError('')

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })

      if (!res.ok) throw new Error('Request failed')

      setSent(true)
    } catch (err: any) {
      setError(err.message || t('auth.forgotPassword.errorDefault'))
    } finally {
      setSending(false)
    }
  }

  if (sent) {
    return (
      <div className="relative min-h-[80vh] flex items-center justify-center py-12 px-4  overflow-hidden">
        <div className="relative w-full max-w-md bg-white/88 backdrop-blur-2xl border border-white/70 rounded-2xl p-8 shadow-lg animate-slide-up">
          <div className="text-center mb-6">
            <div className="w-14 h-14 bg-green-50 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-green-200">
              <Check size={28} className="text-green-600" />
            </div>
            <h1 className="text-2xl font-semibold text-[#111827]">{t('auth.forgotPassword.checkEmail')}</h1>
            <p className="text-gray-500 text-sm mt-2">
              {t('auth.forgotPassword.emailSentTo')}
              <span className="font-medium block mt-1 text-[#111827]">{email}</span>
            </p>
          </div>

          <div className="space-y-4">
            <div className="bg-blue-50 rounded-2xl p-4 text-sm text-[#6c8aff] border border-blue-200 transition-all duration-300">
              {t('auth.forgotPassword.checkSpam')}
            </div>

            <Link href="/login">
              <button className="w-full px-4 py-2.5  text-gray-600 text-sm font-medium rounded-2xl border border-gray-200 hover:border-gray-300 hover:shadow-sm transition-all duration-300">
                {t('auth.forgotPassword.backToLogin')}
              </button>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="relative min-h-[80vh] flex items-center justify-center py-12 px-4  overflow-hidden">
      <div className="relative w-full max-w-md bg-white/88 backdrop-blur-2xl border border-white/70 rounded-2xl p-8 shadow-lg animate-slide-up">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-semibold text-[#111827]">{t('auth.forgotPassword.title')}</h1>
          <p className="text-gray-500 text-sm mt-1">
            {t('auth.forgotPassword.subtitle')}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isOAuthConflict && (
            <div className="p-3 bg-amber-50 text-amber-700 rounded-2xl text-sm border border-amber-200">
              {t('auth.forgotPassword.oauthConflict')}
            </div>
          )}

          {error && (
            <div role="alert" className="p-3 bg-red-50 text-red-600 rounded-2xl text-sm border border-red-200 transition-all duration-300">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-600 mb-1.5">{t('auth.forgotPassword.email')}</label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="your@email.com"
              required
            />
          </div>

          <Button type="submit" className="w-full bg-[#6c8aff] hover:bg-[#5b7eff] text-white font-medium text-sm rounded-2xl transition-all duration-300" isLoading={sending}>
            {t('auth.forgotPassword.submit')}
          </Button>

          <div className="text-center text-sm text-gray-500">
            {t('auth.forgotPassword.rememberPassword')}{' '}
            <Link href="/login" className="text-[#6c8aff] hover:text-[#5b7eff] font-medium transition-colors duration-300">
              {t('auth.login.submit')}
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}
