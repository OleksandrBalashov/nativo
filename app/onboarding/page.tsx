'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { LayoutGrid } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { useTranslation } from '@/lib/i18n'
import { SERVICE_LANGUAGES } from '@/types'
import { getCategoryName } from '@/lib/utils'

const TOTAL_STEPS = 2

export default function OnboardingPage() {
  const router = useRouter()
  const supabase = createClient()
  const { t, language } = useTranslation()

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [step, setStep] = useState(1)
  const [categories, setCategories] = useState<any[]>([])

  const [formData, setFormData] = useState({
    country: 'DE',
    city: '',
    native_languages: [] as string[],
    additional_languages: [] as string[],
    preferred_categories: [] as number[],
  })

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login?redirect=/onboarding')
        return
      }

      // Check if already onboarded
      const { data: userData } = await supabase
        .from('users')
        .select('onboarding_completed, country, city, preferred_service_language, native_languages, additional_languages')
        .eq('id', user.id)
        .single() as { data: any }

      if (userData?.onboarding_completed) {
        router.push('/')
        return
      }

      // Pre-fill from existing user data
      if (userData) {
        setFormData(prev => ({
          ...prev,
          country: userData.country || 'DE',
          city: userData.city || '',
          native_languages: userData.native_languages || [],
          additional_languages: userData.additional_languages || [],
        }))
      }

      // Load categories
      const { data: cats } = await supabase
        .from('categories')
        .select('id, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro, slug, icon')
        .eq('is_active', true)
        .order('sort_order')

      setCategories(cats || [])
      setLoading(false)
    }

    init()
  }, [])

  async function handleFinish() {
    setSubmitting(true)
    try {
      const res = await fetch('/api/users/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          preferred_service_language: formData.native_languages[0] || null,
        }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        console.error('Onboarding API error:', data)
        throw new Error('Failed to save onboarding')
      }

      router.replace('/')
      router.refresh()
    } catch (error) {
      console.error('Onboarding error:', error)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSkip() {
    setSubmitting(true)
    try {
      const res = await fetch('/api/users/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          country: formData.country || 'DE',
          city: formData.city || '',
          native_languages: [],
          additional_languages: [],
          preferred_service_language: null,
          preferred_categories: [],
        }),
      })
      if (!res.ok) throw new Error('Failed')
      router.replace('/')
      router.refresh()
    } catch {
      router.replace('/')
    }
  }

  function toggleNativeLanguage(code: string) {
    setFormData(prev => {
      const isSelected = prev.native_languages.includes(code)
      const native = isSelected
        ? prev.native_languages.filter(l => l !== code)
        : [...prev.native_languages, code]
      // Remove from additional if being added to native
      const additional = isSelected
        ? prev.additional_languages
        : prev.additional_languages.filter(l => l !== code)
      return { ...prev, native_languages: native, additional_languages: additional }
    })
  }

  function toggleAdditionalLanguage(code: string) {
    setFormData(prev => {
      const isSelected = prev.additional_languages.includes(code)
      return {
        ...prev,
        additional_languages: isSelected
          ? prev.additional_languages.filter(l => l !== code)
          : [...prev.additional_languages, code],
      }
    })
  }

  function toggleCategory(id: number) {
    setFormData(prev => ({
      ...prev,
      preferred_categories: prev.preferred_categories.includes(id)
        ? prev.preferred_categories.filter(c => c !== id)
        : prev.preferred_categories.length < 5
          ? [...prev.preferred_categories, id]
          : prev.preferred_categories,
    }))
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="w-8 h-8 border-4 border-[#6c8aff] border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const additionalOptions = SERVICE_LANGUAGES.filter(
    lang => !formData.native_languages.includes(lang.code)
  )

  return (
    <div className="relative min-h-screen  overflow-hidden">
      <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.05)_0%,_transparent_65%)] pointer-events-none" />
      <div className="absolute top-[50px] right-[15%] w-[200px] h-[200px] bg-[#6c8aff] rounded-full blur-[120px] opacity-[0.03] pointer-events-none" />
      <div className="relative max-w-xl mx-auto px-4 py-12">
        {/* Header */}
        <div className="text-center mb-8 animate-slide-up">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-[#6c8aff] to-[#5b7eff] flex items-center justify-center shadow-lg shadow-[#6c8aff]/20">
            <span className="text-2xl text-white font-bold">N</span>
          </div>
          <h1 className="text-2xl font-semibold text-[#111827]">{t('onboarding.title')}</h1>
          <p className="text-gray-500 mt-1">{t('onboarding.subtitle')}</p>
        </div>

        {/* Progress */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {[1, 2].map(s => (
            <div
              key={s}
              className={`h-2 rounded-full transition-all duration-300 ${
                s <= step ? 'bg-[#6c8aff] w-12' : 'bg-gray-200 w-8'
              }`}
            />
          ))}
        </div>

        {/* Steps */}
        <div className="bg-white/88 backdrop-blur-2xl rounded-2xl border border-white/70 shadow-sm p-6 animate-slide-up transition-all duration-300">
          {/* Step 1: Languages */}
          {step === 1 && (
            <div className="space-y-6">
              {/* Native language(s) */}
              <div>
                <div className="text-center mb-4">
                  <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-[#6c8aff]/10 flex items-center justify-center">
                    <span className="text-2xl">🗣</span>
                  </div>
                  <h2 className="text-lg font-semibold text-[#111827]">{t('onboarding.nativeLanguageTitle')}</h2>
                  <p className="text-sm text-gray-500 mt-1">{t('onboarding.nativeLanguageSubtitle')}</p>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {SERVICE_LANGUAGES.map(lang => {
                    const isSelected = formData.native_languages.includes(lang.code)
                    const label = lang[`label_${language}` as keyof typeof lang] || lang.label_en
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => toggleNativeLanguage(lang.code)}
                        className={`p-3 rounded-2xl border-2 text-center transition-all duration-300 ${
                          isSelected
                            ? 'border-[#6c8aff] bg-[#6c8aff]/5 ring-2 ring-[#6c8aff]/20'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <span className={`block text-[10px] font-mono font-bold uppercase mb-1 ${isSelected ? 'text-[#6c8aff]' : 'text-gray-400'}`}>
                          {lang.code}
                        </span>
                        <span className={`text-xs font-medium leading-tight ${isSelected ? 'text-[#5b7eff]' : 'text-[#111827]'}`}>
                          {label}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Additional languages */}
              {formData.native_languages.length > 0 && additionalOptions.length > 0 && (
                <div>
                  <div className="border-t border-gray-100 pt-5">
                    <h3 className="text-sm font-semibold text-[#111827] mb-1">{t('onboarding.additionalLanguageTitle')}</h3>
                    <p className="text-xs text-gray-500 mb-3">{t('onboarding.additionalLanguageSubtitle')}</p>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {additionalOptions.map(lang => {
                      const isSelected = formData.additional_languages.includes(lang.code)
                      const label = lang[`label_${language}` as keyof typeof lang] || lang.label_en
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => toggleAdditionalLanguage(lang.code)}
                          className={`p-3 rounded-2xl border-2 text-center transition-all duration-300 ${
                            isSelected
                              ? 'border-[#22c55e] bg-[#22c55e]/5 ring-1 ring-[#22c55e]/20'
                              : 'border-gray-200 hover:border-gray-300'
                          }`}
                        >
                          <span className={`block text-[10px] font-mono font-bold uppercase mb-1 ${isSelected ? 'text-[#22c55e]' : 'text-gray-400'}`}>
                            {lang.code}
                          </span>
                          <span className={`text-xs font-medium leading-tight ${isSelected ? 'text-[#22c55e]' : 'text-[#111827]'}`}>
                            {label}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 2: Categories */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="text-center">
                <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-[#6c8aff]/10 flex items-center justify-center">
                  <LayoutGrid size={24} className="text-[#6c8aff]" />
                </div>
                <h2 className="text-lg font-semibold text-[#111827]">{t('onboarding.step3Title')}</h2>
                <p className="text-sm text-gray-500 mt-1">{t('onboarding.step3Subtitle')}</p>
                {formData.preferred_categories.length > 0 && (
                  <p className="text-xs text-[#6c8aff] font-medium mt-2">
                    {t('onboarding.selectedCategories', { count: formData.preferred_categories.length })}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[400px] overflow-y-auto">
                {categories.filter(c => c.slug !== 'other').map(cat => {
                  const isSelected = formData.preferred_categories.includes(cat.id)
                  const name = getCategoryName(cat, language)
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCategory(cat.id)}
                      className={`p-3 rounded-2xl border-2 text-left transition-all duration-300 ${
                        isSelected
                          ? 'border-[#6c8aff] bg-[#6c8aff]/5 ring-1 ring-[#6c8aff]/20'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <span className="text-lg block mb-1">{cat.icon || '📌'}</span>
                      <span className={`text-xs font-medium line-clamp-2 ${isSelected ? 'text-[#5b7eff]' : 'text-[#111827]'}`}>
                        {name}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Navigation */}
          <div className="flex items-center justify-between mt-8 pt-6 border-t border-gray-200">
            <button
              type="button"
              onClick={handleSkip}
              disabled={submitting}
              className="text-sm text-gray-500 hover:text-gray-600 transition-colors duration-300"
            >
              {t('onboarding.skip')}
            </button>

            <div className="flex gap-3">
              {step > 1 && (
                <Button
                  variant="outline"
                  onClick={() => setStep(step - 1)}
                >
                  {t('common.back')}
                </Button>
              )}

              {step < TOTAL_STEPS ? (
                <Button
                  onClick={() => setStep(step + 1)}
                  disabled={formData.native_languages.length === 0}
                >
                  {t('onboarding.continue')}
                </Button>
              ) : (
                <Button
                  onClick={handleFinish}
                  isLoading={submitting}
                  className="bg-gradient-to-r from-[#6c8aff] to-[#5b7eff] rounded-2xl transition-all duration-300"
                >
                  {t('onboarding.finish')}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
