'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select } from '@/components/ui/select'
import { ImageUpload } from '@/components/ui/image-upload'
import { SUPPORTED_COUNTRIES, SERVICE_LANGUAGES, getCitiesForCountry } from '@/types'
import { useTranslation } from '@/lib/i18n'
import { getCategoryName, buildCategoryOptions } from '@/lib/utils'
import { FormSkeleton } from '@/components/ui/skeleton'
import { X, Plus, Calendar, CheckCircle, RefreshCw } from 'lucide-react'
import { PackagesEditor } from '@/components/PackagesEditor'
import { ProfileProgressBar } from '@/components/ProfileProgressBar'
import { ProviderProfileSuggestions } from '@/components/ProviderProfileSuggestions'

export default function EditProviderPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createClient()
  const { t, language } = useTranslation()

  const calendarConnectedParam = searchParams.get('calendar_connected')
  const calendarErrorParam = searchParams.get('calendar_error')

  const priceUnits = [
    { value: 'hour', label: t('providerEdit.perHour') },
    { value: 'project', label: t('providerEdit.perProject') },
    { value: 'sqm', label: t('providerEdit.perSqm') },
    { value: 'piece', label: t('providerEdit.perPiece') },
  ]

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [calendarConnected, setCalendarConnected] = useState(false)
  const [calendarSyncing, setCalendarSyncing] = useState(false)
  const [calendarBusySlots, setCalendarBusySlots] = useState(0)
  const [priceSuggestion, setPriceSuggestion] = useState<{ min: number; max: number; avg: number; sample_size: number; scope: string } | null>(null)
  const [priceInsight, setPriceInsight] = useState<string | null>(null)
  const [categories, setCategories] = useState<{ id: number; name_uk: string; name_ru?: string; name_de?: string; name_en?: string; slug: string }[]>([])
  const [userId, setUserId] = useState<string>('')
  const [portfolioImages, setPortfolioImages] = useState<string[]>([])
  const [verificationStatus, setVerificationStatus] = useState<string>('none')
  const [skillInput, setSkillInput] = useState('')
  const [certificateImages, setCertificateImages] = useState<string[]>([])
  const [portfolioPairs, setPortfolioPairs] = useState<Array<{ id?: string; before_image_url: string; after_image_url: string; caption: string }>>([])
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    about_me: '',
    video_url: '',
    category_id: '',
    suggested_category: '',
    country: 'DE',
    city: '',
    service_radius: '25',
    price_from: '',
    price_to: '',
    price_unit: 'hour',
    has_gewerbe: false,
    has_transport: false,
    can_invoice: false,
    native_languages: [] as string[],
    languages_spoken: ['uk', 'ru'] as string[],
    skills: [] as string[],
    faq: [] as Array<{ question: string; answer: string }>,
  })

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    try {
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }

      setUserId(user.id)

      // Load categories
      const { data: cats } = await supabase
        .from('categories')
        .select('id, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro, slug')
        .eq('is_active', true)
        .order('sort_order')

      setCategories(cats || [])

      // Load provider profile
      const res = await fetch('/api/providers/me')
      if (res.ok) {
        const data = await res.json()
        if (data.provider) {
          setFormData({
            title: data.provider.title || '',
            description: data.provider.description || '',
            about_me: data.provider.about_me || '',
            video_url: data.provider.video_url || '',
            category_id: data.provider.category_id?.toString() || '',
            suggested_category: data.provider.suggested_category || '',
            country: data.provider.country || 'DE',
            city: data.provider.city || '',
            service_radius: data.provider.service_radius?.toString() || '25',
            price_from: data.provider.price_from?.toString() || '',
            price_to: data.provider.price_to?.toString() || '',
            price_unit: data.provider.price_unit || 'hour',
            has_gewerbe: data.provider.has_gewerbe || false,
            has_transport: data.provider.has_transport || false,
            can_invoice: data.provider.can_invoice || false,
            native_languages: data.provider.native_languages || [],
            languages_spoken: data.provider.languages_spoken || ['uk', 'ru'],
            skills: data.provider.skills || [],
            faq: data.provider.faq || [],
          })
          setPortfolioImages(data.provider.portfolio_urls || [])
          setCertificateImages(data.provider.certificates || [])
          setVerificationStatus(data.provider.verification_status || 'none')

          // Load before/after pairs
          try {
            const pairsRes = await fetch('/api/providers/me/portfolio-pairs')
            if (pairsRes.ok) {
              const pairsData = await pairsRes.json()
              setPortfolioPairs(pairsData.pairs || [])
            }
          } catch {}
        }
      }

      // Load Google Calendar status
      try {
        const calRes = await fetch('/api/calendar/sync')
        if (calRes.ok) {
          const calData = await calRes.json()
          setCalendarConnected(calData.connected ?? false)
          setCalendarBusySlots(calData.busy_slots_count ?? 0)
        }
      } catch {}
    } catch (error) {
      console.error('Error loading data:', error)
    } finally {
      setLoading(false)
    }
  }

  async function fetchPriceSuggestion(categoryId: string, city: string, unit: string) {
    if (!categoryId) { setPriceSuggestion(null); return; }
    try {
      const params = new URLSearchParams({ category_id: categoryId, unit: unit || 'hour' });
      if (city) params.set('city', city);
      const res = await fetch(`/api/providers/me/price-suggestion?${params}`);
      if (res.ok) {
        const data = await res.json();
        setPriceSuggestion(data.suggestion ?? null);
        setPriceInsight(data.insight ?? null);
      }
    } catch { /* non-critical */ }
  }

  async function handleCalendarSync() {
    setCalendarSyncing(true)
    try {
      const res = await fetch('/api/calendar/sync', { method: 'POST' })
      const data = await res.json()
      if (res.ok) {
        setCalendarBusySlots(data.synced ?? 0)
        alert(t('calendar.googleSyncSuccess'))
      } else {
        alert(data.error || t('calendar.googleSyncError'))
      }
    } catch {
      alert(t('calendar.googleSyncError'))
    } finally {
      setCalendarSyncing(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    const priceFrom = formData.price_from ? parseFloat(formData.price_from) : null
    const priceTo = formData.price_to ? parseFloat(formData.price_to) : null

    if (priceFrom !== null && priceTo !== null && priceTo < priceFrom) {
      alert(t('providerEdit.priceError'))
      return
    }

    setSaving(true)

    try {
      const res = await fetch('/api/providers/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          category_id: formData.category_id ? parseInt(formData.category_id) : null,
          suggested_category: otherCategory && formData.category_id === otherCategory.id.toString() ? formData.suggested_category.trim() || null : null,
          service_radius: parseInt(formData.service_radius),
          price_from: priceFrom,
          price_to: priceTo,
          country: formData.country || 'DE',
          portfolio_urls: portfolioImages,
          native_languages: formData.native_languages,
          languages_spoken: formData.languages_spoken,
          skills: formData.skills,
          about_me: formData.about_me || null,
          video_url: formData.video_url || null,
          certificates: certificateImages,
          faq: formData.faq.filter(f => f.question.trim() && f.answer.trim()),
        }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        alert(data.error || t('providerEdit.saveError'))
        setSaving(false)
        return
      }

      // Save before/after pairs that are new (no id)
      for (const pair of portfolioPairs) {
        if (!pair.id && pair.before_image_url && pair.after_image_url) {
          try {
            await fetch('/api/providers/me/portfolio-pairs', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                before_image_url: pair.before_image_url,
                after_image_url: pair.after_image_url,
                caption: pair.caption || null,
              }),
            })
          } catch {}
        }
      }

      alert(t('providerEdit.saved'))
      router.push('/profile')
    } catch (error) {
      console.error('Error saving provider:', error)
      alert(t('providerEdit.saveError'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <FormSkeleton />
  }

  const cityOptions = getCitiesForCountry(formData.country).map((city) => ({ value: city, label: city }))
  const categoryOptions = buildCategoryOptions(categories, language)
  const otherCategory = categories.find((c) => c.slug === 'other')
  const isOtherCategory = otherCategory && formData.category_id === otherCategory.id.toString()

  const radiusOptions = [
    { value: '5', label: '5 km' },
    { value: '10', label: '10 km' },
    { value: '25', label: '25 km' },
    { value: '50', label: '50 km' },
    { value: '75', label: '75 km' },
    { value: '100', label: '100 km' },
    { value: '150', label: '150 km' },
    { value: '200', label: '200 km' },
  ]

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            {t('providerEdit.title')}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{t('providerEdit.title')}</h1>
          <p className="text-gray-500 mt-2 text-lg">{t('providerEdit.descriptionLabel')}</p>
        </div>
      </div>

      <div className="min-h-[50vh]">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <ProfileProgressBar data={{
            ...formData,
            portfolio_urls: portfolioImages,
            certificates: certificateImages,
            verification_status: verificationStatus,
          }} />

          <ProviderProfileSuggestions
            onApplyDescription={(text) => setFormData({ ...formData, description: text })}
          />

          {calendarConnectedParam && (
            <div role="status" className="mb-4 bg-[#22c55e]/10 text-[#22c55e] rounded-2xl p-3 text-sm border border-[#22c55e]/15">
              {t('calendar.googleConnected')}
            </div>
          )}
          {calendarErrorParam && (
            <div role="alert" className="mb-4 bg-red-500/10 text-red-500 rounded-2xl p-3 text-sm border border-red-500/15">
              {t('calendar.googleSyncError')} ({calendarErrorParam})
            </div>
          )}

          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6">

            <form onSubmit={handleSubmit} className="space-y-6">
              <Input
                label={t('providerEdit.titleLabel')}
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder={t('providerEdit.titlePlaceholder')}
                required
              />

              <Textarea
                label={t('providerEdit.descriptionLabel')}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder={t('providerEdit.descriptionPlaceholder')}
                rows={5}
              />

              {/* About Me */}
              <div>
                <Textarea
                  label={t('providerEdit.aboutMeLabel')}
                  value={formData.about_me}
                  onChange={(e) => setFormData({ ...formData, about_me: e.target.value })}
                  placeholder={t('providerEdit.aboutMePlaceholder')}
                  rows={6}
                />
                <p className="text-xs text-gray-500 mt-1">{t('providerEdit.aboutMeHint')}</p>
              </div>

              {/* Video URL */}
              <div>
                <Input
                  label={t('providerEdit.videoUrlLabel')}
                  value={formData.video_url}
                  onChange={(e) => setFormData({ ...formData, video_url: e.target.value })}
                  placeholder={t('providerEdit.videoUrlPlaceholder')}
                />
                <p className="text-xs text-gray-500 mt-1">{t('providerEdit.videoUrlHint')}</p>
              </div>

              <Select
                label={t('providerEdit.category')}
                value={formData.category_id}
                onChange={(e) => {
                  setFormData({ ...formData, category_id: e.target.value, suggested_category: '' });
                  fetchPriceSuggestion(e.target.value, formData.city, formData.price_unit);
                }}
                options={categoryOptions}
                placeholder={t('providerEdit.selectCategory')}
              />

              {isOtherCategory && (
                <div>
                  <Input
                    label={t('becomeProvider.suggestCategoryLabel')}
                    value={formData.suggested_category}
                    onChange={(e) => setFormData({ ...formData, suggested_category: e.target.value })}
                    placeholder={t('becomeProvider.suggestCategoryPlaceholder')}
                  />
                  <p className="text-xs text-amber-400 mt-1">
                    {t('becomeProvider.suggestCategoryInfo')}
                  </p>
                </div>
              )}

              <Select
                label={t('providerEdit.country') || 'Country'}
                value={formData.country}
                onChange={(e) => setFormData({ ...formData, country: e.target.value, city: '' })}
                options={SUPPORTED_COUNTRIES.map((c) => ({
                  value: c.code,
                  label: c[`label_${language}` as keyof typeof c] as string || c.label_en,
                }))}
              />

              <Select
                label={t('providerEdit.city')}
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                options={[{ value: '', label: t('providerEdit.selectCity') }, ...cityOptions]}
                required
              />

              <Select
                label={t('becomeProvider.serviceRadiusLabel')}
                value={formData.service_radius}
                onChange={(e) => setFormData({ ...formData, service_radius: e.target.value })}
                options={radiusOptions}
              />

              {/* Native Languages */}
              <div>
                <label className="block text-sm font-medium text-[#111827] mb-2">
                  {t('providerEdit.nativeLanguagesLabel')}
                </label>
                <p className="text-xs text-gray-500 mb-3">{t('providerEdit.nativeLanguagesHint')}</p>
                <div className="flex flex-wrap gap-2">
                  {SERVICE_LANGUAGES.map((lang) => {
                    const isSelected = formData.native_languages.includes(lang.code)
                    const label = lang[`label_${language}` as keyof typeof lang] || lang.label_en
                    return (
                      <label
                        key={lang.code}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-sm cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-600 font-medium'
                            : 'bg-white border-gray-200 text-gray-500 hover:border-gray-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={isSelected}
                          onChange={(e) => {
                            const newLangs = e.target.checked
                              ? [...formData.native_languages, lang.code]
                              : formData.native_languages.filter((l) => l !== lang.code)
                            setFormData({ ...formData, native_languages: newLangs })
                          }}
                        />
                        {label}
                      </label>
                    )
                  })}
                </div>
              </div>

              {/* Languages Spoken */}
              <div>
                <label className="block text-sm font-medium text-[#111827] mb-2">
                  {t('becomeProvider.languagesLabel')}
                </label>
                <p className="text-xs text-gray-500 mb-3">{t('becomeProvider.languagesHint')}</p>
                <div className="flex flex-wrap gap-2">
                  {SERVICE_LANGUAGES.map((lang) => {
                    const isSelected = formData.languages_spoken.includes(lang.code)
                    const label = lang[`label_${language}` as keyof typeof lang] || lang.label_en
                    return (
                      <label
                        key={lang.code}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-sm cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#6c8aff]/10 border-[#6c8aff] text-[#5b7eff] font-medium'
                            : 'bg-white border-gray-200 text-gray-500 hover:border-gray-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={isSelected}
                          onChange={(e) => {
                            const newLangs = e.target.checked
                              ? [...formData.languages_spoken, lang.code]
                              : formData.languages_spoken.filter((l) => l !== lang.code)
                            setFormData({ ...formData, languages_spoken: newLangs })
                          }}
                        />
                        {label}
                      </label>
                    )
                  })}
                </div>
              </div>

              {/* Skills / Tags */}
              <div>
                <label className="block text-sm font-medium text-[#111827] mb-2">
                  {t('providerEdit.skillsLabel')}
                </label>
                <p className="text-xs text-gray-500 mb-3">{t('providerEdit.skillsHint')}</p>
                <div className="flex gap-2 mb-3">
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
                    className="flex-1 rounded-xl border border-white/60 bg-white/72 backdrop-blur-md px-4 py-2.5 text-sm text-[#111827] placeholder-[#6b7280] transition-all duration-300 hover:border-white/80 focus:outline-none focus:border-[#6c8aff]/45 focus:ring-2 focus:ring-[#6c8aff]/12"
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

              {/* Verification Status */}
              {verificationStatus !== 'none' && (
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

              <div className="border-t border-gray-200 pt-6">
                <h3 className="font-semibold text-[#111827] mb-4">{t('providerEdit.prices')}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Input
                    label={t('providerEdit.priceFrom')}
                    type="number"
                    value={formData.price_from}
                    onChange={(e) => setFormData({ ...formData, price_from: e.target.value })}
                    placeholder="30"
                  />
                  <Input
                    label={t('providerEdit.priceTo')}
                    type="number"
                    value={formData.price_to}
                    onChange={(e) => setFormData({ ...formData, price_to: e.target.value })}
                    placeholder="80"
                  />
                  <Select
                    label={t('providerEdit.priceUnit')}
                    value={formData.price_unit}
                    onChange={(e) => {
                      setFormData({ ...formData, price_unit: e.target.value });
                      fetchPriceSuggestion(formData.category_id, formData.city, e.target.value);
                    }}
                    options={priceUnits}
                  />
                </div>

                {/* AI Price Suggestion */}
                {priceSuggestion && (
                  <div className="mt-3 p-3 rounded-xl bg-[#6c8aff]/5 border border-[#6c8aff]/15">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#5b7eff]">
                          ✨ {t('priceSuggestion.title')}
                        </p>
                        <p className="text-sm text-gray-700 mt-0.5">
                          {t('priceSuggestion.range')
                            .replace('{{min}}', String(priceSuggestion.min))
                            .replace('{{max}}', String(priceSuggestion.max))}
                        </p>
                        <p className="text-xs text-gray-400 mt-0.5">
                          {t('priceSuggestion.hint').replace('{{count}}', String(priceSuggestion.sample_size))}
                          {priceSuggestion.scope === 'global' ? ' (platform-wide)' : ''}
                        </p>
                        {priceInsight && (
                          <p className="text-xs text-gray-500 mt-1 italic">{priceInsight}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, price_from: String(priceSuggestion.min), price_to: String(priceSuggestion.max) })}
                        className="text-xs px-3 py-1.5 rounded-lg bg-[#6c8aff]/15 text-[#5b7eff] hover:bg-[#6c8aff]/25 transition-colors font-medium"
                      >
                        {t('priceSuggestion.apply')}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Service Packages */}
              <PackagesEditor />

              {/* Google Calendar Integration */}
              <div className="border-t border-gray-200 pt-6">
                <div className="flex items-center gap-2 mb-2">
                  <Calendar size={18} className="text-[#5b7eff]" />
                  <h3 className="font-semibold text-[#111827]">{t('calendar.googleConnect')}</h3>
                  {calendarConnected && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#22c55e]/10 text-[#22c55e] text-xs font-medium">
                      <CheckCircle size={12} />
                      {t('calendar.calendarConnected')}
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-500 mb-3">
                  {calendarConnected ? t('calendar.googleConnectedDesc') : t('calendar.googleConnectDesc')}
                </p>
                {calendarConnected ? (
                  <div className="flex items-center gap-3 flex-wrap">
                    <p className="text-xs text-gray-400">
                      {t('calendar.busySlotsCount').replace('{{count}}', String(calendarBusySlots))}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleCalendarSync}
                      disabled={calendarSyncing}
                      className="rounded-xl text-sm h-8 px-3 gap-1"
                    >
                      <RefreshCw size={14} className={calendarSyncing ? 'animate-spin' : ''} />
                      {calendarSyncing ? t('common.loading') : t('calendar.googleSync')}
                    </Button>
                  </div>
                ) : (
                  <a
                    href="/api/calendar/auth"
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-xl bg-[#6c8aff]/10 text-[#5b7eff] hover:bg-[#6c8aff]/20 transition-colors"
                  >
                    <Calendar size={16} />
                    {t('calendar.googleConnect')}
                  </a>
                )}
              </div>

              <div className="border-t border-gray-200 pt-6">
                <h3 className="font-semibold text-[#111827] mb-4">{t('providerEdit.portfolio')}</h3>
                <p className="text-sm text-gray-500 mb-4">
                  {t('providerEdit.portfolioHint')}
                </p>
                <ImageUpload
                  bucket="portfolios"
                  userId={userId}
                  multiple
                  maxFiles={10}
                  currentImages={portfolioImages}
                  onUpload={(urls) => setPortfolioImages([...portfolioImages, ...urls])}
                  onRemove={(url) => setPortfolioImages(portfolioImages.filter((u) => u !== url))}
                />
              </div>

              {/* Certificates */}
              <div className="border-t border-gray-200 pt-6">
                <h3 className="font-semibold text-[#111827] mb-2">{t('providerEdit.certificatesLabel')}</h3>
                <p className="text-sm text-gray-500 mb-4">{t('providerEdit.certificatesHint')}</p>
                <ImageUpload
                  bucket="certificates"
                  userId={userId}
                  multiple
                  maxFiles={8}
                  currentImages={certificateImages}
                  onUpload={(urls) => setCertificateImages([...certificateImages, ...urls])}
                  onRemove={(url) => setCertificateImages(certificateImages.filter((u) => u !== url))}
                />
              </div>

              {/* FAQ */}
              <div className="border-t border-gray-200 pt-6">
                <h3 className="font-semibold text-[#111827] mb-2">{t('providerEdit.faqLabel')}</h3>
                <p className="text-sm text-gray-500 mb-4">{t('providerEdit.faqHint')}</p>
                <div className="space-y-4">
                  {formData.faq.map((item, index) => (
                    <div key={index} className="p-4 border border-gray-200 rounded-xl space-y-3 relative">
                      <button
                        type="button"
                        onClick={() => {
                          const newFaq = formData.faq.filter((_, i) => i !== index)
                          setFormData({ ...formData, faq: newFaq })
                        }}
                        className="absolute top-3 right-3 text-gray-500 hover:text-red-400 transition-colors"
                      >
                        <X size={16} />
                      </button>
                      <Input
                        label={t('providerEdit.faqQuestion')}
                        value={item.question}
                        onChange={(e) => {
                          const newFaq = [...formData.faq]
                          newFaq[index] = { ...newFaq[index], question: e.target.value }
                          setFormData({ ...formData, faq: newFaq })
                        }}
                      />
                      <Textarea
                        label={t('providerEdit.faqAnswer')}
                        value={item.answer}
                        onChange={(e) => {
                          const newFaq = [...formData.faq]
                          newFaq[index] = { ...newFaq[index], answer: e.target.value }
                          setFormData({ ...formData, faq: newFaq })
                        }}
                        rows={3}
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, faq: [...formData.faq, { question: '', answer: '' }] })}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl bg-[#6c8aff]/10 text-[#5b7eff] hover:bg-[#6c8aff]/20 transition-colors"
                  >
                    <Plus size={16} />
                    {t('providerEdit.addFaq')}
                  </button>
                </div>
              </div>

              {/* Before/After Gallery */}
              <div className="border-t border-gray-200 pt-6">
                <h3 className="font-semibold text-[#111827] mb-2">{t('providerEdit.beforeAfterLabel')}</h3>
                <p className="text-sm text-gray-500 mb-4">{t('providerEdit.beforeAfterHint')}</p>
                <div className="space-y-4">
                  {portfolioPairs.map((pair, index) => (
                    <div key={pair.id || index} className="p-4 border border-gray-200 rounded-xl relative">
                      <button
                        type="button"
                        onClick={async () => {
                          if (pair.id) {
                            try {
                              await fetch(`/api/providers/me/portfolio-pairs?id=${pair.id}`, { method: 'DELETE' })
                            } catch {}
                          }
                          setPortfolioPairs(portfolioPairs.filter((_, i) => i !== index))
                        }}
                        className="absolute top-3 right-3 text-gray-500 hover:text-red-400 transition-colors z-10"
                      >
                        <X size={16} />
                      </button>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-gray-500 mb-2">{t('providerEdit.beforeImage')}</label>
                          <ImageUpload
                            bucket="portfolio-pairs"
                            userId={userId}
                            maxFiles={1}
                            currentImages={pair.before_image_url ? [pair.before_image_url] : []}
                            onUpload={(urls) => {
                              const newPairs = [...portfolioPairs]
                              newPairs[index] = { ...newPairs[index], before_image_url: urls[0] }
                              setPortfolioPairs(newPairs)
                            }}
                            onRemove={() => {
                              const newPairs = [...portfolioPairs]
                              newPairs[index] = { ...newPairs[index], before_image_url: '' }
                              setPortfolioPairs(newPairs)
                            }}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-500 mb-2">{t('providerEdit.afterImage')}</label>
                          <ImageUpload
                            bucket="portfolio-pairs"
                            userId={userId}
                            maxFiles={1}
                            currentImages={pair.after_image_url ? [pair.after_image_url] : []}
                            onUpload={(urls) => {
                              const newPairs = [...portfolioPairs]
                              newPairs[index] = { ...newPairs[index], after_image_url: urls[0] }
                              setPortfolioPairs(newPairs)
                            }}
                            onRemove={() => {
                              const newPairs = [...portfolioPairs]
                              newPairs[index] = { ...newPairs[index], after_image_url: '' }
                              setPortfolioPairs(newPairs)
                            }}
                          />
                        </div>
                      </div>
                      <Input
                        label={t('providerEdit.caption')}
                        value={pair.caption}
                        onChange={(e) => {
                          const newPairs = [...portfolioPairs]
                          newPairs[index] = { ...newPairs[index], caption: e.target.value }
                          setPortfolioPairs(newPairs)
                        }}
                        className="mt-3"
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => setPortfolioPairs([...portfolioPairs, { before_image_url: '', after_image_url: '', caption: '' }])}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl bg-[#6c8aff]/10 text-[#5b7eff] hover:bg-[#6c8aff]/20 transition-colors"
                  >
                    <Plus size={16} />
                    {t('providerEdit.addPair')}
                  </button>
                </div>
              </div>

              <div className="border-t border-gray-200 pt-6">
                <h3 className="font-semibold text-[#111827] mb-4">{t('providerEdit.additionalInfo')}</h3>
                <div className="space-y-3">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.has_gewerbe}
                      onChange={(e) => setFormData({ ...formData, has_gewerbe: e.target.checked })}
                      className="w-5 h-5 rounded border-gray-300 bg-white"
                    />
                    <span className="text-gray-600">{t('providerEdit.hasGewerbe')}</span>
                  </label>

                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.has_transport}
                      onChange={(e) => setFormData({ ...formData, has_transport: e.target.checked })}
                      className="w-5 h-5 rounded border-gray-300 bg-white"
                    />
                    <span className="text-gray-600">{t('providerEdit.hasTransport')}</span>
                  </label>

                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.can_invoice}
                      onChange={(e) => setFormData({ ...formData, can_invoice: e.target.checked })}
                      className="w-5 h-5 rounded border-gray-300 bg-white"
                    />
                    <span className="text-gray-600">{t('providerEdit.canInvoice')}</span>
                  </label>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <Button type="submit" isLoading={saving} className="flex-1 rounded-xl">
                  {t('providerEdit.saveProfile')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.back()}
                  className="rounded-xl"
                >
                  {t('common.cancel')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
