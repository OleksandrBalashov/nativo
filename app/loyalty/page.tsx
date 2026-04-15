'use client'

import { useState, useEffect } from 'react'
import { useTranslation } from '@/lib/i18n'
import { Star, Gift, TrendingUp, ShoppingBag, Clock, Award, ArrowLeft } from 'lucide-react'
import Link from 'next/link'

const TIER_CONFIG: Record<string, { color: string; bg: string; border: string; icon: string }> = {
  bronze: { color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', icon: '🥉' },
  silver: { color: 'text-gray-600', bg: 'bg-gray-50', border: 'border-gray-300', icon: '🥈' },
  gold: { color: 'text-amber-600', bg: 'bg-amber-50/80', border: 'border-amber-300', icon: '🥇' },
  platinum: { color: 'text-purple-600', bg: 'bg-purple-50', border: 'border-purple-200', icon: '💎' },
}

const TX_ICONS: Record<string, React.ReactNode> = {
  order_earn: <ShoppingBag size={14} />,
  review_earn: <Star size={14} />,
  referral_earn: <Gift size={14} />,
  welcome_earn: <Award size={14} />,
  offpeak_bonus: <Clock size={14} />,
  redeem_discount: <TrendingUp size={14} />,
}

export default function LoyaltyPage() {
  const { t } = useTranslation()
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [])

  useEffect(() => {
    fetch('/api/loyalty')
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setData(d) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-gray-300 border-t-[#6c8aff] rounded-full animate-spin" />
      </div>
    )
  }

  const loyalty = data?.loyalty || { points: 0, lifetime_points: 0, tier: 'bronze', tier_discount_pct: 0 }
  const tierInfo = data?.tierInfo || { current: 'bronze', nextTier: 'silver', pointsToNext: 500 }
  const transactions = data?.transactions || []
  const tier = TIER_CONFIG[loyalty.tier] || TIER_CONFIG.bronze

  const progressToNext = tierInfo.nextThreshold
    ? Math.round(((loyalty.lifetime_points - (tierInfo.nextThreshold - tierInfo.pointsToNext - tierInfo.pointsToNext)) / tierInfo.pointsToNext) * 100)
    : 100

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
          <div className="text-4xl mb-3">{tier.icon}</div>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">
            {t('loyalty.title')}
          </h1>
          <p className="text-gray-500 mt-2 text-lg">
            {t('loyalty.subtitle')}
          </p>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Points & Tier Card */}
        <div className={`rounded-2xl border ${tier.border} ${tier.bg} p-6`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-sm text-gray-500">{t('loyalty.balance')}</p>
              <p className="text-4xl font-bold text-gray-900">{loyalty.points}</p>
              <p className="text-xs text-gray-500">{t('loyalty.points')}</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-500">{t('loyalty.tier')}</p>
              <p className={`text-lg font-bold ${tier.color}`}>
                {t(`loyalty.tiers.${loyalty.tier}`)}
              </p>
              {loyalty.tier_discount_pct > 0 && (
                <p className="text-xs text-emerald-600 font-medium">
                  {t('loyalty.discount')}: {loyalty.tier_discount_pct}%
                </p>
              )}
            </div>
          </div>

          {/* Progress to next tier */}
          {tierInfo.nextTier && (
            <div>
              <div className="flex justify-between text-xs text-gray-500 mb-1">
                <span>{t(`loyalty.tiers.${loyalty.tier}`)}</span>
                <span>{tierInfo.pointsToNext} {t('loyalty.nextTier')}</span>
              </div>
              <div className="w-full bg-white/60 rounded-full h-2">
                <div
                  className="h-2 rounded-full bg-[#6c8aff] transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(5, 100 - (tierInfo.pointsToNext / (tierInfo.nextThreshold || 1) * 100)))}%` }}
                />
              </div>
            </div>
          )}
          {!tierInfo.nextTier && (
            <p className="text-xs text-emerald-600 font-medium">{t('loyalty.maxTier')}</p>
          )}
        </div>

        {/* How to earn / redeem */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <TrendingUp size={16} className="text-emerald-500" />
              {t('loyalty.earnTitle')}
            </h3>
            <ul className="space-y-2">
              {[1, 2, 3, 4].map(i => (
                <li key={i} className="text-xs text-gray-600 flex items-start gap-2">
                  <span className="text-emerald-500 mt-0.5">+</span>
                  {t(`loyalty.earn${i}`)}
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Gift size={16} className="text-[#6c8aff]" />
              {t('loyalty.redeemTitle')}
            </h3>
            <ul className="space-y-2">
              {[1, 2, 3].map(i => (
                <li key={i} className="text-xs text-gray-600 flex items-start gap-2">
                  <span className="text-[#6c8aff] mt-0.5">→</span>
                  {t(`loyalty.redeem${i}`)}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Transaction History */}
        <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-5">
          <h3 className="text-sm font-semibold text-gray-900 mb-4">{t('loyalty.history')}</h3>
          {transactions.length === 0 ? (
            <p className="text-xs text-gray-500 text-center py-4">{t('loyalty.noHistory')}</p>
          ) : (
            <div className="space-y-3">
              {transactions.map((tx: any) => (
                <div key={tx.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-gray-50 border border-gray-100 flex items-center justify-center text-gray-500">
                      {TX_ICONS[tx.type] || <Star size={14} />}
                    </div>
                    <div>
                      <p className="text-xs font-medium text-gray-700">{tx.description || tx.type}</p>
                      <p className="text-xs text-gray-400">
                        {new Date(tx.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <span className={`text-sm font-bold ${tx.points > 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                    {tx.points > 0 ? '+' : ''}{tx.points}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
