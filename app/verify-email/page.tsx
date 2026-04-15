'use client'

import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Mail } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { useTranslation } from '@/lib/i18n'

export default function VerifyEmailPage() {
  const searchParams = useSearchParams()
  const email = searchParams.get('email')
  const supabase = createClient()
  const { t } = useTranslation()

  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function resendVerification() {
    if (!email) return

    setSending(true)
    setError('')

    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      })

      if (error) throw error

      setSent(true)
    } catch (err: any) {
      setError(err.message || t('verifyEmail.resendError'))
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="min-h-screen  flex items-center justify-center py-12 px-4">
      <div className="w-full max-w-md bg-white/88 backdrop-blur-2xl border border-white/70 rounded-2xl overflow-hidden shadow-lg transition-all duration-300">
        <div className="text-center px-6 pt-8 pb-4">
          <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <Mail size={32} className="text-[#6c8aff]" />
          </div>
          <h1 className="text-2xl font-semibold text-[#111827]">{t('verifyEmail.title')}</h1>
          <p className="text-gray-500 mt-2">
            {t('verifyEmail.subtitle')}
            {email && <span className="font-medium text-[#111827] block mt-1">{email}</span>}
          </p>
        </div>

        <div className="px-6 pb-8 space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-sm text-[#6c8aff] transition-all duration-300">
            <p className="font-medium mb-1">{t('verifyEmail.instructions')}</p>
            <ol className="list-decimal list-inside space-y-1 text-gray-600">
              <li>{t('verifyEmail.step1')}</li>
              <li>{t('verifyEmail.step2')}</li>
              <li>{t('verifyEmail.step3')}</li>
            </ol>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-700 transition-all duration-300">
            <p>{t('verifyEmail.checkSpam')}</p>
          </div>

          {error && (
            <div className="p-3 bg-red-50 text-red-600 rounded-2xl text-sm transition-all duration-300">
              {error}
            </div>
          )}

          {sent && (
            <div className="p-3 bg-green-50 text-green-600 rounded-2xl text-sm transition-all duration-300">
              {t('verifyEmail.resent')}
            </div>
          )}

          <div className="text-center text-sm text-gray-500">
            {t('verifyEmail.notReceived')}{' '}
            <button
              onClick={resendVerification}
              disabled={sending || sent}
              className="text-[#6c8aff] hover:text-[#5b7eff] font-medium disabled:opacity-50 transition-colors duration-300"
            >
              {sending ? t('verifyEmail.sending') : t('verifyEmail.resend')}
            </button>
          </div>

          <div className="border-t border-gray-200 pt-4 mt-4">
            <Link href="/login">
              <Button variant="outline" className="w-full rounded-2xl transition-all duration-300">
                {t('verifyEmail.backToLogin')}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
