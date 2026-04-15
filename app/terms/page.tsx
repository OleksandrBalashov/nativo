'use client'

import { useTranslation } from '@/lib/i18n'

export default function TermsPage() {
  const { t } = useTranslation()

  return (
    <div className="min-h-screen">
      {/* Hero Header - dark */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            {t('terms.title')}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{t('terms.title')}</h1>
        </div>
      </div>

      {/* Content - light */}
      <div className="">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="max-w-4xl mx-auto bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-8">
            <p className="text-[#374151] mb-6 text-lg">
              {t('terms.intro')}
            </p>
            <div className="space-y-4 text-[#374151]">
              <p>{t('terms.rule1')}</p>
              <p>{t('terms.rule2')}</p>
              <p>{t('terms.rule3')}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
