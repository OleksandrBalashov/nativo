'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select } from '@/components/ui/select'
import { ImageUpload } from '@/components/ui/image-upload'
import { useTranslation } from '@/lib/i18n'
import { getCategoryName, buildCategoryOptions } from '@/lib/utils'
import { SUPPORTED_COUNTRIES, SERVICE_LANGUAGES, getCitiesForCountry } from '@/types'
import { FormSkeleton } from '@/components/ui/skeleton'
import { Check, AlertTriangle, X } from 'lucide-react'

const TOTAL_STEPS = 4

const RADIUS_OPTIONS = [
  { value: '5', label: '5 km' },
  { value: '10', label: '10 km' },
  { value: '25', label: '25 km' },
  { value: '50', label: '50 km' },
  { value: '75', label: '75 km' },
  { value: '100', label: '100 km' },
  { value: '150', label: '150 km' },
  { value: '200', label: '200 km' },
]

const STEP_LABELS = ['step1', 'step2', 'step3', 'step4'] as const

export default function BecomeProviderPage() {
  const { t, language } = useTranslation()
  const router = useRouter()
  const supabase = createClient()

  const priceUnits = [
    { value: 'hour', label: t('becomeProvider.priceUnits.perHour') },
    { value: 'project', label: t('becomeProvider.priceUnits.perProject') },
    { value: 'day', label: t('becomeProvider.priceUnits.perDay') },
    { value: 'piece', label: t('becomeProvider.priceUnits.perPiece') },
  ]

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [existingProvider, setExistingProvider] = useState<any>(null)
  const [categories, setCategories] = useState<any[]>([])
  const [step, setStep] = useState(1)
  const [error, setError] = useState('')

  const [formData, setFormData] = useState({
    category_id: '',
    suggested_category: '',
    title: '',
    description: '',
    country: 'DE',
    city: '',
    native_languages: [] as string[],
    languages_spoken: ['uk', 'ru'] as string[],
    service_radius: '25',
    price_from: '',
    price_to: '',
    price_unit: 'hour',
    has_gewerbe: false,
    has_transport: false,
    can_invoice: false,
    passport_photo_url: '',
    gewerbe_url: '',
    passport_first_name: '',
    passport_last_name: '',
    passport_dob: '',
    passport_number: '',
    portfolio_urls: '',
    skills: [] as string[],
  })
  const [skillInput, setSkillInput] = useState('')

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    try {
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login?redirect=/become-provider')
        return
      }

      setCurrentUser(user)

      // Check if already a provider
      const { data: provider } = await supabase
        .from('providers')
        .select('*')
        .eq('user_id', user.id)
        .single() as { data: any }

      if (provider) {
        setExistingProvider(provider)
        setFormData({
          category_id: provider.category_id?.toString() || '',
          suggested_category: provider.suggested_category || '',
          title: provider.title || '',
          description: provider.description || '',
          country: provider.country || 'DE',
          city: provider.city || '',
          native_languages: provider.native_languages || [],
          languages_spoken: provider.languages_spoken || ['uk', 'ru'],
          service_radius: provider.service_radius?.toString() || '25',
          price_from: provider.price_from?.toString() || '',
          price_to: provider.price_to?.toString() || '',
          price_unit: provider.price_unit || 'hour',
          has_gewerbe: provider.has_gewerbe || false,
          has_transport: provider.has_transport || false,
          can_invoice: provider.can_invoice || false,
          passport_photo_url: provider.passport_photo_url || '',
          gewerbe_url: provider.gewerbe_url || '',
          passport_first_name: provider.passport_first_name || '',
          passport_last_name: provider.passport_last_name || '',
          passport_dob: provider.passport_dob || '',
          passport_number: provider.passport_number || '',
          portfolio_urls: provider.portfolio_urls?.join('\n') || '',
          skills: provider.skills || [],
        })
      }

      // Load categories
      const { data: cats } = await supabase
        .from('categories')
        .select('*')
        .eq('is_active', true)
        .order('sort_order')

      setCategories(cats || [])
    } catch (error) {
      console.error('Error loading data:', error)
    } finally {
      setLoading(false)
    }
  }

  // Find "Other" category
  const otherCategory = categories.find((c) => c.slug === 'other')
  const isOtherCategory = otherCategory && formData.category_id === otherCategory.id.toString()

  // Verification status for existing providers
  const verificationStatus = existingProvider?.verification_status || 'none'

  function validateStep(s: number): boolean {
    setError('')
    if (s === 1) {
      if (!formData.category_id) { setError(t('becomeProvider.categoryPlaceholder')); return false }
      if (isOtherCategory && !formData.suggested_category.trim()) { setError(t('becomeProvider.suggestCategoryPlaceholder')); return false }
      if (!formData.title.trim()) { setError(t('becomeProvider.titlePlaceholder')); return false }
      if (!formData.description.trim()) { setError(t('becomeProvider.descriptionPlaceholder')); return false }
      if (!formData.city) { setError(t('becomeProvider.cityPlaceholder')); return false }
    }
    if (s === 3 && !existingProvider) {
      if (!formData.passport_photo_url) { setError(t('becomeProvider.passportPhotoHint')); return false }
      if (!formData.passport_first_name.trim()) { setError(t('becomeProvider.passportFirstName')); return false }
      if (!formData.passport_last_name.trim()) { setError(t('becomeProvider.passportLastName')); return false }
      if (!formData.passport_dob) { setError(t('becomeProvider.passportDob')); return false }
      if (!formData.passport_number.trim()) { setError(t('becomeProvider.passportNumber')); return false }
    }
    return true
  }

  function handleNextStep() {
    if (validateStep(step)) {
      setStep(step + 1)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    // Guard: if not on the last step, advance instead of submitting
    if (!existingProvider && step < TOTAL_STEPS) {
      handleNextStep()
      return
    }

    if (!validateStep(step)) return

    setSubmitting(true)
    setError('')

    try {
      const portfolioUrls = formData.portfolio_urls
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)

      const providerPayload = {
        category_id: parseInt(formData.category_id),
        suggested_category: isOtherCategory ? formData.suggested_category.trim() : null,
        title: formData.title,
        description: formData.description,
        country: formData.country || 'DE',
        city: formData.city,
        native_languages: formData.native_languages,
        languages_spoken: formData.languages_spoken.length > 0 ? formData.languages_spoken : ['uk', 'ru'],
        service_radius: parseInt(formData.service_radius),
        price_from: formData.price_from ? parseFloat(formData.price_from) : null,
        price_to: formData.price_to ? parseFloat(formData.price_to) : null,
        price_unit: formData.price_unit,
        has_gewerbe: formData.has_gewerbe,
        has_transport: formData.has_transport,
        can_invoice: formData.can_invoice,
        portfolio_urls: portfolioUrls.length > 0 ? portfolioUrls : null,
        skills: formData.skills,
      }

      if (existingProvider) {
        // Update existing provider
        const { error: updateError } = await (supabase as any)
          .from('providers')
          .update(providerPayload)
          .eq('id', existingProvider.id)

        if (updateError) throw updateError

        alert(t('becomeProvider.successUpdate'))
        router.push('/profile')
      } else {
        // Create new provider
        const { data: newProvider, error: insertError } = await (supabase as any)
          .from('providers')
          .insert({ ...providerPayload, user_id: currentUser.id })
          .select('id')
          .single()

        if (insertError) throw insertError

        // Update user as provider
        await (supabase as any)
          .from('users')
          .update({ is_provider: true })
          .eq('id', currentUser.id)

        // Submit verification data
        if (formData.passport_photo_url && formData.passport_first_name) {
          try {
            const verifyResponse = await fetch('/api/provider/verification', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                providerId: newProvider.id,
                passportFirstName: formData.passport_first_name.trim(),
                passportLastName: formData.passport_last_name.trim(),
                passportDob: formData.passport_dob,
                passportNumber: formData.passport_number.trim(),
                passportPhotoUrl: formData.passport_photo_url,
                gewerbeUrl: formData.gewerbe_url || null,
              }),
            })

            const verifyData = await verifyResponse.json()

            if (!verifyResponse.ok) {
              if (verifyData.error === 'DUPLICATE_PASSPORT') {
                setError(t('becomeProvider.duplicatePassportError'))
                setSubmitting(false)
                return
              }
            }
          } catch (verifyErr) {
            console.error('Verification submission error:', verifyErr)
            // Provider was created, verification can be retried later
          }
        }

        // Notify admin about suggested category
        if (isOtherCategory && formData.suggested_category.trim()) {
          try {
            await fetch('/api/provider/suggest-category', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                suggestedCategory: formData.suggested_category.trim(),
                providerId: newProvider.id,
              }),
            })
          } catch {
            // Non-critical
          }
        }

        alert(t('becomeProvider.successCreate'))
        router.push('/profile')
      }
    } catch (error) {
      console.error('Error saving provider:', error)
      setError(t('becomeProvider.error'))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return <FormSkeleton />
  }

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8 text-center">
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            {existingProvider ? t('becomeProvider.editTitle') : t('becomeProvider.title')}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">
            {existingProvider ? t('becomeProvider.editTitle') : t('becomeProvider.title')}
          </h1>
          <p className="text-gray-500 mt-2 text-lg">
            {existingProvider
              ? t('becomeProvider.editSubtitle')
              : t('becomeProvider.subtitle')}
          </p>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Progress Steps */}
        {!existingProvider && (
          <div className="flex items-center justify-center mb-8">
            {[1, 2, 3, 4].map((s) => (
              <div key={s} className="flex items-center">
                <div className="flex flex-col items-center">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                      step >= s
                        ? 'bg-[#6c8aff] text-white'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                    aria-label={t(`becomeProvider.${STEP_LABELS[s - 1]}`)}
                  >
                    {step > s ? (
                      <Check size={16} />
                    ) : s}
                  </div>
                  <span className="text-xs text-gray-500 mt-1 hidden sm:block">
                    {t(`becomeProvider.${STEP_LABELS[s - 1]}`)}
                  </span>
                </div>
                {s < TOTAL_STEPS && (
                  <div
                    className={`w-8 sm:w-12 h-1 mx-1 rounded ${
                      step > s ? 'bg-[#6c8aff]' : 'bg-gray-200'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="p-3 bg-red-500/10 text-red-400 rounded-xl text-sm mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-4 sm:p-6 shadow-glass">
          {/* Step 1: Basic Info */}
          {(step === 1 || existingProvider) && (
            <div className="space-y-4">
              <h3 className="font-semibold text-[#111827] mb-4">{t('becomeProvider.basicInfo')}</h3>

              <Select
                label={t('becomeProvider.categoryLabel')}
                value={formData.category_id}
                onChange={(e) => setFormData({ ...formData, category_id: e.target.value, suggested_category: '' })}
                options={buildCategoryOptions(categories, language)}
                placeholder={t('becomeProvider.categoryPlaceholder')}
                required
              />

              {isOtherCategory && (
                <div>
                  <Input
                    label={t('becomeProvider.suggestCategoryLabel')}
                    value={formData.suggested_category}
                    onChange={(e) => setFormData({ ...formData, suggested_category: e.target.value })}
                    placeholder={t('becomeProvider.suggestCategoryPlaceholder')}
                    required
                  />
                  <p className="text-xs text-amber-400 mt-1 flex items-center gap-1">
                    <AlertTriangle size={16} className="flex-shrink-0" />
                    {t('becomeProvider.suggestCategoryInfo')}
                  </p>
                </div>
              )}

              <Input
                label={t('becomeProvider.titleLabel')}
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder={t('becomeProvider.titlePlaceholder')}
                required
              />

              <Textarea
                label={t('becomeProvider.descriptionLabel')}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder={t('becomeProvider.descriptionPlaceholder')}
                rows={4}
                required
              />

              <Select
                label={t('becomeProvider.countryLabel') || 'Country'}
                value={formData.country}
                onChange={(e) => setFormData({ ...formData, country: e.target.value, city: '' })}
                options={SUPPORTED_COUNTRIES.map((c) => ({
                  value: c.code,
                  label: c[`label_${language}` as keyof typeof c] as string || c.label_en,
                }))}
              />

              <Select
                label={t('becomeProvider.cityLabel')}
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                options={getCitiesForCountry(formData.country).map((city) => ({ value: city, label: city }))}
                placeholder={t('becomeProvider.cityPlaceholder')}
                required
              />

              {/* Native languages */}
              <div>
                <label className="block text-sm font-medium text-[#111827] mb-2">
                  {t('providerEdit.nativeLanguagesLabel')}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {SERVICE_LANGUAGES.map((lang) => {
                    const checked = formData.native_languages.includes(lang.code);
                    const label = lang[`label_${language}` as keyof typeof lang] || lang.label_en;
                    return (
                      <label
                        key={lang.code}
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer transition-all ${
                          checked
                            ? 'border-emerald-400 bg-emerald-50 text-emerald-600'
                            : 'border-white/60 hover:border-white/80'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const langs = e.target.checked
                              ? [...formData.native_languages, lang.code]
                              : formData.native_languages.filter((l) => l !== lang.code);
                            setFormData({ ...formData, native_languages: langs });
                          }}
                          className="sr-only"
                        />
                        <span className="text-sm">{label}</span>
                      </label>
                    );
                  })}
                </div>
                <p className="text-xs text-gray-500 mt-1">{t('providerEdit.nativeLanguagesHint')}</p>
              </div>

              {/* Languages spoken */}
              <div>
                <label className="block text-sm font-medium text-[#111827] mb-2">
                  {t('becomeProvider.languagesLabel')}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {SERVICE_LANGUAGES.map((lang) => {
                    const checked = formData.languages_spoken.includes(lang.code);
                    const label = lang[`label_${language}` as keyof typeof lang] || lang.label_en;
                    return (
                      <label
                        key={lang.code}
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer transition-all ${
                          checked
                            ? 'border-[#6c8aff] bg-[#6c8aff]/10 text-[#5b7eff]'
                            : 'border-white/60 hover:border-white/80'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const langs = e.target.checked
                              ? [...formData.languages_spoken, lang.code]
                              : formData.languages_spoken.filter((l) => l !== lang.code);
                            setFormData({ ...formData, languages_spoken: langs });
                          }}
                          className="sr-only"
                        />
                        <span className="text-sm">{label}</span>
                      </label>
                    );
                  })}
                </div>
                <p className="text-xs text-gray-500 mt-1">{t('becomeProvider.languagesHint')}</p>
              </div>

              <Select
                label={t('becomeProvider.serviceRadiusLabel')}
                value={formData.service_radius}
                onChange={(e) => setFormData({ ...formData, service_radius: e.target.value })}
                options={RADIUS_OPTIONS}
                placeholder={t('becomeProvider.serviceRadiusPlaceholder')}
              />
              {formData.city && formData.service_radius && (
                <p className="text-xs text-gray-500 -mt-2">
                  {t('becomeProvider.radiusKm').replace('{radius}', formData.service_radius).replace('{city}', formData.city)}
                </p>
              )}
            </div>
          )}

          {/* Skills (shown in step 1 or when editing) */}
          {(step === 1 || existingProvider) && (
            <div className={`space-y-3 ${!existingProvider && step !== 1 ? 'hidden' : ''} ${existingProvider ? 'mt-4' : ''}`}>
              <label className="block text-sm font-medium text-gray-900">
                {t('providerEdit.skillsLabel')}
              </label>
              <p className="text-xs text-gray-500">{t('providerEdit.skillsHint')}</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      const skill = skillInput.trim()
                      if (skill && !formData.skills.includes(skill)) {
                        setFormData({ ...formData, skills: [...formData.skills, skill] })
                        setSkillInput('')
                      }
                    }
                  }}
                  placeholder={t('providerEdit.skillsPlaceholder')}
                  className="flex-1 rounded-xl border border-white/60 bg-white/72 backdrop-blur-md px-4 py-2.5 text-sm text-gray-900 placeholder-[#6b7280] transition-all duration-300 hover:border-white/80 focus:outline-none focus:border-[#6c8aff]/45 focus:ring-2 focus:ring-[#6c8aff]/12"
                />
                <button
                  type="button"
                  onClick={() => {
                    const skill = skillInput.trim()
                    if (skill && !formData.skills.includes(skill)) {
                      setFormData({ ...formData, skills: [...formData.skills, skill] })
                      setSkillInput('')
                    }
                  }}
                  className="px-4 py-2.5 text-sm font-medium rounded-xl bg-[#6c8aff]/10 text-[#5b7eff] hover:bg-[#6c8aff]/20 transition-colors"
                >
                  {t('providerEdit.addSkill')}
                </button>
              </div>
              {formData.skills.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {formData.skills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#6c8aff]/10 text-[#5b7eff] text-sm font-medium"
                    >
                      {skill}
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, skills: formData.skills.filter((s) => s !== skill) })}
                        className="w-4 h-4 rounded-full bg-[#6c8aff]/20 text-[#5b7eff] flex items-center justify-center hover:bg-[#6c8aff]/30 transition-colors"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 2: Pricing */}
          {(step === 2 || existingProvider) && (
            <div className={`space-y-4 ${!existingProvider && step !== 2 ? 'hidden' : ''} ${existingProvider ? 'mt-6 pt-6 border-t border-gray-100' : ''}`}>
              <h3 className="font-semibold text-[#111827] mb-4">{t('becomeProvider.pricingTitle')}</h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label={t('becomeProvider.priceFromLabel')}
                  type="number"
                  value={formData.price_from}
                  onChange={(e) => setFormData({ ...formData, price_from: e.target.value })}
                  placeholder="20"
                />
                <Input
                  label={t('becomeProvider.priceToLabel')}
                  type="number"
                  value={formData.price_to}
                  onChange={(e) => setFormData({ ...formData, price_to: e.target.value })}
                  placeholder="50"
                />
              </div>

              <Select
                label={t('becomeProvider.priceUnitLabel')}
                value={formData.price_unit}
                onChange={(e) => setFormData({ ...formData, price_unit: e.target.value })}
                options={priceUnits}
              />

              <div className="space-y-3 mt-4">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.has_gewerbe}
                    onChange={(e) => setFormData({ ...formData, has_gewerbe: e.target.checked })}
                    className="w-5 h-5 rounded border-gray-200 bg-[#f3f4f6]"
                  />
                  <div>
                    <span className="font-medium text-[#111827]">{t('becomeProvider.hasGewerbe')}</span>
                    <p className="text-sm text-gray-500">{t('becomeProvider.hasGewerbeDesc')}</p>
                  </div>
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.can_invoice}
                    onChange={(e) => setFormData({ ...formData, can_invoice: e.target.checked })}
                    className="w-5 h-5 rounded border-gray-200 bg-[#f3f4f6]"
                  />
                  <div>
                    <span className="font-medium text-[#111827]">{t('becomeProvider.canInvoice')}</span>
                    <p className="text-sm text-gray-500">{t('becomeProvider.canInvoiceDesc')}</p>
                  </div>
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.has_transport}
                    onChange={(e) => setFormData({ ...formData, has_transport: e.target.checked })}
                    className="w-5 h-5 rounded border-gray-200 bg-[#f3f4f6]"
                  />
                  <div>
                    <span className="font-medium text-[#111827]">{t('becomeProvider.hasTransport')}</span>
                    <p className="text-sm text-gray-500">{t('becomeProvider.hasTransportDesc')}</p>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* Step 3: Verification */}
          {(step === 3 || existingProvider) && (
            <div className={`space-y-4 ${!existingProvider && step !== 3 ? 'hidden' : ''} ${existingProvider ? 'mt-6 pt-6 border-t border-gray-100' : ''}`}>
              <h3 className="font-semibold text-[#111827] mb-2">{t('becomeProvider.verificationTitle')}</h3>
              <p className="text-sm text-gray-500 mb-4">{t('becomeProvider.verificationSubtitle')}</p>

              {/* Show status badge for existing providers */}
              {existingProvider && verificationStatus !== 'none' && (
                <div className={`p-3 rounded-xl text-sm font-medium ${
                  verificationStatus === 'approved' ? 'bg-emerald-500/10 text-emerald-400' :
                  verificationStatus === 'pending' ? 'bg-amber-500/10 text-amber-400' :
                  'bg-red-500/10 text-red-400'
                }`}>
                  {verificationStatus === 'approved' && t('becomeProvider.verificationApproved')}
                  {verificationStatus === 'pending' && t('becomeProvider.verificationPending')}
                  {verificationStatus === 'rejected' && t('becomeProvider.verificationRejected')}
                </div>
              )}

              {/* Show form if new provider or verification not yet submitted / rejected */}
              {(!existingProvider || verificationStatus === 'none' || verificationStatus === 'rejected') && (
                <>
                  {/* Passport Photo Upload */}
                  <div>
                    <label className="block text-sm font-medium text-[#111827] mb-2">
                      {t('becomeProvider.passportPhotoLabel')} *
                    </label>
                    <ImageUpload
                      bucket="documents"
                      userId={currentUser?.id || ''}
                      maxFiles={1}
                      currentImages={formData.passport_photo_url ? [formData.passport_photo_url] : []}
                      onUpload={(urls) => setFormData({ ...formData, passport_photo_url: urls[0] })}
                      onRemove={() => setFormData({ ...formData, passport_photo_url: '' })}
                      hint={t('becomeProvider.passportPhotoHint')}
                    />
                  </div>

                  {/* Gewerbeschein Upload */}
                  <div>
                    <label className="block text-sm font-medium text-[#111827] mb-2">
                      {t('becomeProvider.gewerbePhotoLabel')}
                    </label>
                    <ImageUpload
                      bucket="documents"
                      userId={currentUser?.id || ''}
                      maxFiles={1}
                      currentImages={formData.gewerbe_url ? [formData.gewerbe_url] : []}
                      onUpload={(urls) => setFormData({ ...formData, gewerbe_url: urls[0] })}
                      onRemove={() => setFormData({ ...formData, gewerbe_url: '' })}
                      hint={t('becomeProvider.gewerbePhotoHint')}
                    />
                  </div>

                  {/* Passport Data Fields */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input
                      label={`${t('becomeProvider.passportFirstName')} *`}
                      value={formData.passport_first_name}
                      onChange={(e) => setFormData({ ...formData, passport_first_name: e.target.value })}
                      required={!existingProvider}
                    />
                    <Input
                      label={`${t('becomeProvider.passportLastName')} *`}
                      value={formData.passport_last_name}
                      onChange={(e) => setFormData({ ...formData, passport_last_name: e.target.value })}
                      required={!existingProvider}
                    />
                    <Input
                      label={`${t('becomeProvider.passportDob')} *`}
                      type="date"
                      value={formData.passport_dob}
                      onChange={(e) => setFormData({ ...formData, passport_dob: e.target.value })}
                      max={new Date().toISOString().split('T')[0]}
                      required={!existingProvider}
                    />
                    <Input
                      label={`${t('becomeProvider.passportNumber')} *`}
                      value={formData.passport_number}
                      onChange={(e) => setFormData({ ...formData, passport_number: e.target.value })}
                      required={!existingProvider}
                    />
                  </div>

                  <p className="text-xs text-gray-500">
                    {t('verification.privacyNote')}
                  </p>
                </>
              )}
            </div>
          )}

          {/* Step 4: Portfolio */}
          {(step === 4 || existingProvider) && (
            <div className={`space-y-4 ${!existingProvider && step !== 4 ? 'hidden' : ''} ${existingProvider ? 'mt-6 pt-6 border-t border-gray-100' : ''}`}>
              <h3 className="font-semibold text-[#111827] mb-4">{t('becomeProvider.portfolioTitle')}</h3>

              <Textarea
                label={t('becomeProvider.portfolioLabel')}
                value={formData.portfolio_urls}
                onChange={(e) => setFormData({ ...formData, portfolio_urls: e.target.value })}
                placeholder="https://instagram.com/your_work&#10;https://your-portfolio.com"
                rows={4}
                helperText={t('becomeProvider.portfolioHelper')}
              />
            </div>
          )}

          {/* Navigation */}
          <div className="flex gap-3 mt-6 pt-6 border-t border-gray-100">
            {!existingProvider && step > 1 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => { setStep(step - 1); setError('') }}
                className="rounded-xl"
              >
                {t('becomeProvider.back')}
              </Button>
            )}

            {!existingProvider && step < TOTAL_STEPS ? (
              <Button
                type="button"
                onClick={handleNextStep}
                className="flex-1 rounded-xl"
              >
                {t('becomeProvider.next')}
              </Button>
            ) : (
              <Button type="submit" isLoading={submitting} className="flex-1 rounded-xl">
                {existingProvider ? t('becomeProvider.saveChanges') : t('becomeProvider.createProfile')}
              </Button>
            )}
          </div>
        </form>

        {/* Benefits */}
        {!existingProvider && (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-4 shadow-glass hover:shadow-glass-hover hover:-translate-y-0.5 transition-all duration-300">
              <div className="text-2xl mb-2">💰</div>
              <p className="text-sm font-medium text-[#111827]">{t('becomeProvider.benefitFreeTitle')}</p>
              <p className="text-xs text-gray-500">{t('becomeProvider.benefitFreeDesc')}</p>
            </div>
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-4 shadow-glass hover:shadow-glass-hover hover:-translate-y-0.5 transition-all duration-300">
              <div className="text-2xl mb-2">📱</div>
              <p className="text-sm font-medium text-[#111827]">{t('becomeProvider.benefitInstantTitle')}</p>
              <p className="text-xs text-gray-500">{t('becomeProvider.benefitInstantDesc')}</p>
            </div>
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-4 shadow-glass hover:shadow-glass-hover hover:-translate-y-0.5 transition-all duration-300">
              <div className="text-2xl mb-2">🤝</div>
              <p className="text-sm font-medium text-[#111827]">{t('becomeProvider.benefitCommunityTitle')}</p>
              <p className="text-xs text-gray-500">{t('becomeProvider.benefitCommunityDesc')}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
