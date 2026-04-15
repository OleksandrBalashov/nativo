'use client'

import { useState } from 'react'
import { isValidEmail } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'

export function NewsletterForm() {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [message, setMessage] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)

    if (!isValidEmail(email)) {
      setStatus('error')
      setMessage(t('newsletter.invalidEmail'))
      return
    }

    setStatus('loading')
    try {
      const res = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || t('newsletter.error'))
      }
      setStatus('success')
      setMessage(t('newsletter.success'))
      setEmail('')
    } catch (error: any) {
      setStatus('error')
      setMessage(error.message || t('newsletter.error'))
    }
  }

  return (
    <form className="space-y-3" onSubmit={handleSubmit}>
      <div className="relative">
        <input
          type="email"
          placeholder={t('newsletter.placeholder')}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full px-4 py-3 rounded-2xl bg-white/72 backdrop-blur-md border border-white/65 text-gray-900 placeholder-[#4b5563] focus:outline-none focus:border-[#6c8aff] focus:ring-2 focus:ring-[#6c8aff]/20 transition-all duration-300"
        />
      </div>
      <button
        type="submit"
        disabled={status === 'loading'}
        className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#6c8aff] to-[#5b7eff] text-white font-medium hover:shadow-lg hover:shadow-[#6c8aff]/20 transition-all duration-300 hover:-translate-y-0.5 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {status === 'loading' ? '...' : t('newsletter.subscribe')}
      </button>
      {message && (
        <p className={`text-xs ${status === 'error' ? 'text-red-400' : 'text-emerald-400'}`}>
          {message}
        </p>
      )}
    </form>
  )
}
