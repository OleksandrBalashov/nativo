'use client'

import { useState, useEffect } from 'react'
import { useTranslation } from '@/lib/i18n'
import { Gift, Copy, Check, Users, TrendingUp, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { ShareButtons } from '@/components/ShareButtons'

export default function ReferralsPage() {
  const { t } = useTranslation()
  const [code, setCode] = useState('')
  const [stats, setStats] = useState({ total: 0, qualified: 0, earned: 0 })
  const [credits, setCredits] = useState({ balance: 0, total_earned: 0 })
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)
  const [applyCode, setApplyCode] = useState('')
  const [applyStatus, setApplyStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const [applyMessage, setApplyMessage] = useState('')

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [])

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    try {
      const res = await fetch('/api/referrals')
      if (res.ok) {
        const data = await res.json()
        setCode(data.code || '')
        setStats(data.stats || { total: 0, qualified: 0, earned: 0 })
        setCredits(data.credits || { balance: 0, total_earned: 0 })
      }
    } catch {} finally {
      setLoading(false)
    }
  }

  async function copyCode() {
    const url = `${window.location.origin}/register?ref=${code}`
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      // Fallback for HTTP or unsupported browsers
      const textarea = document.createElement('textarea')
      textarea.value = url
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const referralUrl = typeof window !== 'undefined' ? `${window.location.origin}/register?ref=${code}` : ''

  async function handleApplyCode() {
    if (!applyCode.trim()) return
    setApplyStatus('idle')
    try {
      const res = await fetch('/api/referrals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: applyCode.trim() }),
      })
      const data = await res.json()
      if (res.ok) {
        setApplyStatus('success')
        setApplyMessage(t('referral.codeApplied'))
      } else {
        setApplyStatus('error')
        setApplyMessage(data.error || t('referral.invalidCode'))
      }
    } catch {
      setApplyStatus('error')
      setApplyMessage(t('referral.invalidCode'))
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-gray-300 border-t-[#6c8aff] rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8 text-center">
          <Link href="/profile" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors absolute left-4 sm:left-6 lg:left-8 top-10">
            <ArrowLeft size={16} />
            {t('common.back')}
          </Link>
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-[#6c8aff] to-[#5b7eff] flex items-center justify-center">
            <Gift size={28} className="text-white" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">
            {t('referral.title')}
          </h1>
          <p className="text-gray-500 mt-2 text-lg max-w-md mx-auto">
            {t('referral.subtitle')}
          </p>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Referral Code Card */}
        <div className="bg-gradient-to-br from-[#6c8aff]/5 to-[#5b7eff]/10 border border-[#6c8aff]/15 rounded-2xl p-6">
          <p className="text-sm font-medium text-gray-600 mb-2">{t('referral.yourCode')}</p>
          <div className="flex items-center gap-3">
            <div className="flex-1 bg-white/75 backdrop-blur-xl rounded-xl px-4 py-3 border border-white/65 font-mono text-lg font-bold text-gray-900 tracking-wider text-center">
              {code || '...'}
            </div>
            <button
              onClick={copyCode}
              className="p-3 rounded-xl bg-white/72 backdrop-blur-md border border-white/65 hover:bg-white/88 transition-colors"
            >
              {copied ? <Check size={20} className="text-emerald-500" /> : <Copy size={20} className="text-gray-500" />}
            </button>
          </div>
          {copied && (
            <p className="text-xs text-emerald-600 mt-2 text-center">{t('referral.copied')}</p>
          )}

          <div className="mt-4">
            <ShareButtons
              url={referralUrl}
              title={t('referral.shareMessage')}
              description={t('referral.subtitle')}
            />
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-4 text-center">
            <Users size={20} className="mx-auto mb-2 text-[#6c8aff]" />
            <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
            <p className="text-xs text-gray-500">{t('referral.invitesSent')}</p>
          </div>
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-4 text-center">
            <Check size={20} className="mx-auto mb-2 text-emerald-500" />
            <p className="text-2xl font-bold text-gray-900">{stats.qualified}</p>
            <p className="text-xs text-gray-500">{t('referral.qualified')}</p>
          </div>
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-4 text-center">
            <TrendingUp size={20} className="mx-auto mb-2 text-amber-500" />
            <p className="text-2xl font-bold text-gray-900">{stats.earned}€</p>
            <p className="text-xs text-gray-500">{t('referral.earned')}</p>
          </div>
        </div>

        {/* How it works */}
        <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">{t('referral.howItWorks')}</h3>
          <div className="space-y-4">
            {[1, 2, 3].map((step) => (
              <div key={step} className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[#6c8aff]/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-bold text-[#6c8aff]">{step}</span>
                </div>
                <p className="text-sm text-gray-600 pt-1">{t(`referral.step${step}`)}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between">
            <span className="text-sm text-gray-500">{t('referral.bonus')}</span>
            <span className="text-lg font-bold text-[#6c8aff]">15€</span>
          </div>
        </div>

        {/* Apply a code */}
        <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-6">
          <h3 className="text-sm font-medium text-gray-700 mb-3">{t('referral.enterCode')}</h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={applyCode}
              onChange={(e) => { setApplyCode(e.target.value.toUpperCase()); setApplyStatus('idle') }}
              placeholder={t('referral.enterCodePlaceholder')}
              className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-mono uppercase outline-none focus:border-[#6c8aff] transition-colors"
            />
            <Button onClick={handleApplyCode} className="bg-[#6c8aff] hover:bg-[#5b7eff]">
              {t('referral.apply')}
            </Button>
          </div>
          {applyStatus !== 'idle' && (
            <p className={`text-xs mt-2 ${applyStatus === 'success' ? 'text-emerald-600' : 'text-red-500'}`}>
              {applyMessage}
            </p>
          )}
        </div>

        {/* Credits balance */}
        {credits.balance > 0 && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-emerald-800">Credit Balance</p>
              <p className="text-xs text-emerald-600">Available for your next order</p>
            </div>
            <span className="text-2xl font-bold text-emerald-700">{credits.balance}€</span>
          </div>
        )}
      </div>
    </div>
  )
}
