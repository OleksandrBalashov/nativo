'use client'

import { useMemo } from 'react'
import { useTranslation } from '@/lib/i18n'
import { CheckCircle2, Circle, AlertCircle, TrendingUp, Camera, FileText, Globe, Star, Shield, Zap } from 'lucide-react'

interface ProviderData {
  title?: string
  description?: string
  about_me?: string
  category_id?: number | string
  city?: string
  country?: string
  price_from?: number | string
  price_to?: number | string
  languages_spoken?: string[]
  native_languages?: string[]
  skills?: string[]
  portfolio_urls?: string[]
  certificates?: string[]
  video_url?: string
  faq?: Array<{ question: string; answer: string }>
  has_gewerbe?: boolean
  can_invoice?: boolean
  has_transport?: boolean
  is_verified?: boolean
  verification_status?: string
  rating?: number
  reviews_count?: number
}

interface ProfileStep {
  key: string
  weight: number
  completed: boolean
  icon: React.ReactNode
  tip?: string
}

export function ProfileProgressBar({ data }: { data: ProviderData }) {
  const { t } = useTranslation()

  const steps = useMemo<ProfileStep[]>(() => [
    {
      key: 'title',
      weight: 10,
      completed: !!(data.title && data.title.length >= 5),
      icon: <FileText size={16} />,
      tip: undefined,
    },
    {
      key: 'description',
      weight: 10,
      completed: !!(data.description && data.description.length >= 20),
      icon: <FileText size={16} />,
    },
    {
      key: 'category',
      weight: 10,
      completed: !!data.category_id,
      icon: <FileText size={16} />,
    },
    {
      key: 'city',
      weight: 10,
      completed: !!data.city,
      icon: <Globe size={16} />,
    },
    {
      key: 'price',
      weight: 8,
      completed: !!(data.price_from || data.price_to),
      icon: <TrendingUp size={16} />,
    },
    {
      key: 'about',
      weight: 8,
      completed: !!(data.about_me && data.about_me.length >= 50),
      icon: <FileText size={16} />,
      tip: 'tipAbout',
    },
    {
      key: 'languages',
      weight: 7,
      completed: !!(data.languages_spoken && data.languages_spoken.length >= 2),
      icon: <Globe size={16} />,
    },
    {
      key: 'skills',
      weight: 7,
      completed: !!(data.skills && data.skills.length >= 3),
      icon: <Star size={16} />,
      tip: 'tipSkills',
    },
    {
      key: 'portfolio',
      weight: 10,
      completed: !!(data.portfolio_urls && data.portfolio_urls.length >= 3),
      icon: <Camera size={16} />,
      tip: 'tipPortfolio',
    },
    {
      key: 'certificates',
      weight: 5,
      completed: !!(data.certificates && data.certificates.length > 0),
      icon: <Shield size={16} />,
    },
    {
      key: 'gewerbe',
      weight: 5,
      completed: !!data.has_gewerbe,
      icon: <Shield size={16} />,
    },
    {
      key: 'verification',
      weight: 10,
      completed: data.verification_status === 'approved' || data.is_verified === true,
      icon: <Shield size={16} />,
      tip: 'tipVerification',
    },
  ], [data])

  const totalWeight = steps.reduce((sum, s) => sum + s.weight, 0)
  const completedWeight = steps.reduce((sum, s) => sum + (s.completed ? s.weight : 0), 0)
  const percentage = Math.round((completedWeight / totalWeight) * 100)

  const incomplete = steps.filter(s => !s.completed)
  const topTips = incomplete.slice(0, 3)

  const getColor = () => {
    if (percentage >= 90) return { bar: 'bg-emerald-500', text: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200' }
    if (percentage >= 66) return { bar: 'bg-[#6c8aff]', text: 'text-[#5b7eff]', bg: 'bg-[#6c8aff]/5', border: 'border-[#6c8aff]/15' }
    if (percentage >= 33) return { bar: 'bg-amber-500', text: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200' }
    return { bar: 'bg-red-500', text: 'text-red-600', bg: 'bg-red-50', border: 'border-red-200' }
  }

  const colors = getColor()

  return (
    <div className={`rounded-2xl border ${colors.border} ${colors.bg} p-5 mb-6`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <TrendingUp size={18} className={colors.text} />
          <span className="text-sm font-semibold text-gray-900">
            {t('profileProgress.title')}
          </span>
        </div>
        <span className={`text-lg font-bold ${colors.text}`}>{percentage}%</span>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-gray-200/60 rounded-full h-2.5 mb-4">
        <div
          className={`h-2.5 rounded-full ${colors.bar} transition-all duration-700 ease-out`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      {/* Completed Steps Count */}
      <p className="text-xs text-gray-500 mb-3">
        {t('profileProgress.completed')}: {steps.filter(s => s.completed).length}/{steps.length}
      </p>

      {/* AI Coaching Tips */}
      {topTips.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-700 flex items-center gap-1.5">
            <Zap size={14} className="text-amber-500" />
            {t('profileProgress.tipsTitle')}
          </p>
          {topTips.map((step) => (
            <div key={step.key} className="flex items-start gap-2 bg-white/80 rounded-xl px-3 py-2 border border-gray-100">
              <Circle size={14} className="text-gray-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs font-medium text-gray-700">
                  {t(`profileProgress.steps.${step.key}`)}
                </p>
                {step.tip && (
                  <p className="text-xs text-gray-500 mt-0.5">
                    {t(`profileProgress.${step.tip}`)}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* All done message */}
      {percentage === 100 && (
        <div className="flex items-center gap-2 bg-white/80 rounded-xl px-3 py-2.5 border border-emerald-200">
          <CheckCircle2 size={16} className="text-emerald-500" />
          <p className="text-xs font-medium text-emerald-700">
            {t('profileProgress.allDone')}
          </p>
        </div>
      )}
    </div>
  )
}
