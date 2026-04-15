'use client'

import { useState, useEffect } from 'react'
import { Package, Plus, X, Check } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useTranslation } from '@/lib/i18n'

interface ServicePackage {
  id?: string
  tier: 'basic' | 'standard' | 'premium'
  title: string
  description: string
  price: string
  delivery_time: string
  features: string[]
}

const TIERS = ['basic', 'standard', 'premium'] as const

const TIER_STYLES = {
  basic: { badge: 'bg-gray-100 text-gray-600 border-gray-200', border: 'border-gray-200' },
  standard: { badge: 'bg-[#6c8aff]/10 text-[#5b7eff] border-[#6c8aff]/20', border: 'border-[#6c8aff]/30' },
  premium: { badge: 'bg-amber-100 text-amber-600 border-amber-200', border: 'border-amber-300/50' },
}

export function PackagesEditor() {
  const { t } = useTranslation()
  const [packages, setPackages] = useState<ServicePackage[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState<string | null>(null)

  useEffect(() => {
    loadPackages()
  }, [])

  async function loadPackages() {
    try {
      const res = await fetch('/api/providers/me/packages')
      if (res.ok) {
        const data = await res.json()
        setPackages(
          (data.packages || []).map((p: any) => ({
            id: p.id,
            tier: p.tier,
            title: p.title || '',
            description: p.description || '',
            price: p.price?.toString() || '',
            delivery_time: p.delivery_time || '',
            features: p.features || [],
          }))
        )
      }
    } catch {
      // silently fail
    } finally {
      setLoading(false)
    }
  }

  function addPackage() {
    const usedTiers = packages.map((p) => p.tier)
    const nextTier = TIERS.find((t) => !usedTiers.includes(t))
    if (!nextTier) return

    setPackages([
      ...packages,
      {
        tier: nextTier,
        title: '',
        description: '',
        price: '',
        delivery_time: '',
        features: [],
      },
    ])
  }

  async function savePackage(index: number) {
    const pkg = packages[index]
    if (!pkg.title.trim() || !pkg.price) return

    setSaving(pkg.tier)
    try {
      const res = await fetch('/api/providers/me/packages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: pkg.id || undefined,
          tier: pkg.tier,
          title: pkg.title,
          description: pkg.description,
          price: parseFloat(pkg.price),
          delivery_time: pkg.delivery_time,
          features: pkg.features.filter((f) => f.trim()),
        }),
      })
      if (res.ok) {
        const data = await res.json()
        const updated = [...packages]
        updated[index] = {
          ...updated[index],
          id: data.package?.id || updated[index].id,
        }
        setPackages(updated)
      }
    } catch {
      // silently fail
    } finally {
      setSaving(null)
    }
  }

  async function removePackage(index: number) {
    const pkg = packages[index]
    if (pkg.id) {
      try {
        await fetch(`/api/providers/me/packages?id=${pkg.id}`, { method: 'DELETE' })
      } catch {
        // silently fail
      }
    }
    setPackages(packages.filter((_, i) => i !== index))
  }

  function updatePackage(index: number, field: keyof ServicePackage, value: any) {
    const updated = [...packages]
    updated[index] = { ...updated[index], [field]: value }
    setPackages(updated)
  }

  function addFeature(index: number) {
    const updated = [...packages]
    updated[index] = { ...updated[index], features: [...updated[index].features, ''] }
    setPackages(updated)
  }

  function updateFeature(pkgIndex: number, featureIndex: number, value: string) {
    const updated = [...packages]
    const features = [...updated[pkgIndex].features]
    features[featureIndex] = value
    updated[pkgIndex] = { ...updated[pkgIndex], features }
    setPackages(updated)
  }

  function removeFeature(pkgIndex: number, featureIndex: number) {
    const updated = [...packages]
    updated[pkgIndex] = {
      ...updated[pkgIndex],
      features: updated[pkgIndex].features.filter((_, i) => i !== featureIndex),
    }
    setPackages(updated)
  }

  if (loading) {
    return (
      <div className="border-t border-gray-200 pt-6">
        <h3 className="font-semibold text-[#111827] mb-2 flex items-center gap-2">
          <Package size={18} className="text-[#5b7eff]" />
          {t('packages.editPackages')}
        </h3>
        <div className="animate-pulse space-y-3">
          <div className="h-24 bg-gray-100 rounded-xl" />
        </div>
      </div>
    )
  }

  const canAddMore = packages.length < 3

  return (
    <div className="border-t border-gray-200 pt-6">
      <h3 className="font-semibold text-[#111827] mb-2 flex items-center gap-2">
        <Package size={18} className="text-[#5b7eff]" />
        {t('packages.editPackages')}
      </h3>
      <p className="text-sm text-gray-500 mb-4">{t('packages.editPackagesHint')}</p>

      <div className="space-y-4">
        {packages.map((pkg, index) => {
          const styles = TIER_STYLES[pkg.tier]
          return (
            <div key={pkg.tier} className={`p-4 border-2 rounded-xl relative ${styles.border}`}>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${styles.badge}`}>
                    {t(`packages.${pkg.tier}`)}
                  </span>
                  {pkg.id && (
                    <span className="text-xs text-[#22c55e] flex items-center gap-1">
                      <Check size={12} /> saved
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removePackage(index)}
                  className="text-gray-400 hover:text-red-400 transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label={t('packages.packageTitle')}
                    value={pkg.title}
                    onChange={(e) => updatePackage(index, 'title', e.target.value)}
                    placeholder={t('packages.packageTitlePlaceholder')}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      label={t('packages.packagePrice')}
                      type="number"
                      value={pkg.price}
                      onChange={(e) => updatePackage(index, 'price', e.target.value)}
                      placeholder="50"
                    />
                    <Input
                      label={t('packages.packageDeliveryTime')}
                      value={pkg.delivery_time}
                      onChange={(e) => updatePackage(index, 'delivery_time', e.target.value)}
                      placeholder={t('packages.packageDeliveryTimePlaceholder')}
                    />
                  </div>
                </div>

                <Textarea
                  label={t('packages.packageDescription')}
                  value={pkg.description}
                  onChange={(e) => updatePackage(index, 'description', e.target.value)}
                  placeholder={t('packages.packageDescriptionPlaceholder')}
                  rows={2}
                />

                {/* Features list */}
                <div>
                  <label className="block text-sm font-medium text-[#111827] mb-2">
                    {t('packages.packageFeatures')}
                  </label>
                  <div className="space-y-2">
                    {pkg.features.map((feature, fi) => (
                      <div key={fi} className="flex items-center gap-2">
                        <Check size={14} className="text-[#22c55e] flex-shrink-0" />
                        <input
                          type="text"
                          value={feature}
                          onChange={(e) => updateFeature(index, fi, e.target.value)}
                          placeholder={t('packages.packageFeaturePlaceholder')}
                          className="flex-1 rounded-lg border border-white/60 bg-white/72 backdrop-blur-md px-3 py-1.5 text-sm text-[#111827] placeholder-[#6b7280] focus:outline-none focus:border-[#6c8aff]/45 focus:ring-1 focus:ring-[#6c8aff]/12"
                        />
                        <button
                          type="button"
                          onClick={() => removeFeature(index, fi)}
                          className="text-gray-400 hover:text-red-400 transition-colors"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => addFeature(index)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
                    >
                      <Plus size={12} />
                      {t('packages.addFeature')}
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => savePackage(index)}
                  disabled={saving === pkg.tier || !pkg.title.trim() || !pkg.price}
                  className="w-full py-2 px-4 rounded-xl text-sm font-medium bg-[#6c8aff]/10 text-[#5b7eff] hover:bg-[#6c8aff]/20 transition-colors disabled:opacity-50"
                >
                  {saving === pkg.tier ? '...' : pkg.id ? t('providerEdit.saveProfile') : t('packages.addPackage')}
                </button>
              </div>
            </div>
          )
        })}

        {canAddMore && (
          <button
            type="button"
            onClick={addPackage}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl bg-[#6c8aff]/10 text-[#5b7eff] hover:bg-[#6c8aff]/20 transition-colors"
          >
            <Plus size={16} />
            {t('packages.addPackage')} ({packages.length}/3)
          </button>
        )}
      </div>
    </div>
  )
}
