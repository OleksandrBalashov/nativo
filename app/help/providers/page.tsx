'use client'

import Link from 'next/link'
import { useTranslation } from '@/lib/i18n'

export default function ProvidersHelpPage() {
  const { t } = useTranslation()

  return (
    <div className="min-h-screen">
      {/* Hero Header - dark */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            {t('help.faq.title')}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{t('help.faq.title')}</h1>
          <p className="text-gray-500 mt-2 text-lg">
            {t('help.faq.subtitle')}
          </p>
        </div>
      </div>

      {/* FAQ content - light */}
      <div className="">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="max-w-4xl space-y-4">
            {[
              { q: t('help.faq.q1'), a: t('help.faq.a1') },
              { q: t('help.faq.q2'), a: t('help.faq.a2') },
              { q: t('help.faq.q3'), a: t('help.faq.a3') },
              { q: t('help.faq.q4'), a: t('help.faq.a4') },
              { q: t('help.faq.q5'), a: t('help.faq.a5') },
              { q: t('help.faq.q6'), a: t('help.faq.a6') },
              { q: t('help.faq.q7'), a: t('help.faq.a7') },
              { q: t('help.faq.q8'), a: t('help.faq.a8') },
            ].map((item, index) => (
              <div key={index} className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 hover:shadow-md transition-shadow">
                <h2 className="text-lg font-semibold text-[#111827] mb-2">{item.q}</h2>
                <p className="text-gray-600">{item.a}</p>
              </div>
            ))}
          </div>

          <div className="mt-8">
            <Link className="text-[#6c8aff] hover:text-[#5b7eff] transition-colors" href="/become-provider">
              {t('help.faq.becomeProvider')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
