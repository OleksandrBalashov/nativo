'use client';

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { AlertCircle, User, FileText, Star } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { ProviderCard } from '@/components/cards/provider-card'
import { RequestCard } from '@/components/cards/request-card'
import { getCategoryName } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'
import { CategoryDetailSkeleton } from '@/components/ui/skeleton'

export default function CategoryPage() {
  const params = useParams<{ slug: string }>()
  const supabase = createClient()
  const { t, language } = useTranslation()

  const [category, setCategory] = useState<any>(null)
  const [providers, setProviders] = useState<any[]>([])
  const [requests, setRequests] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadData()
  }, [params.slug])

  async function loadData() {
    setLoading(true)

    // Get category
    const { data: categoryData } = await supabase
      .from('categories')
      .select('*')
      .eq('slug', params.slug as string)
      .single()

    if (!categoryData) {
      setLoading(false)
      return
    }

    const cat = categoryData as any
    setCategory(cat)

    // Get providers in this category
    const { data: providersData } = await supabase
      .from('providers')
      .select(`
        *,
        users!providers_user_id_fkey(full_name, avatar_url),
        categories(slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro)
      `)
      .eq('category_id', cat.id)
      .eq('is_active', true)
      .order('rating', { ascending: false })
      .limit(12)

    setProviders(providersData || [])

    // Get requests in this category
    const { data: requestsData } = await supabase
      .from('requests')
      .select(`
        *,
        users!requests_user_id_fkey(full_name, avatar_url),
        categories(slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro)
      `)
      .eq('category_id', cat.id)
      .eq('status', 'open')
      .order('created_at', { ascending: false })
      .limit(6)

    setRequests(requestsData || [])
    setLoading(false)
  }

  if (loading) {
    return <CategoryDetailSkeleton />
  }

  if (!category) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-14 h-14 rounded-2xl bg-white/75 backdrop-blur-xl border border-white/65 flex items-center justify-center mx-auto mb-4">
            <AlertCircle size={28} className="text-gray-600" />
          </div>
          <h3 className="font-medium text-gray-900 mb-1">{t('common.notFound') || 'Not found'}</h3>
          <p className="text-gray-500 text-sm">The category you are looking for does not exist.</p>
        </div>
      </div>
    )
  }

  const categoryName = getCategoryName(category, language)

  return (
    <div className="min-h-screen ">
      {/* Hero Header */}
      <div className="relative border-b border-gray-200 bg-white">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8 relative">
          {/* Breadcrumbs */}
          <nav className="inline-flex items-center gap-1.5 text-xs text-gray-400 mb-5 leading-none">
            <Link href="/" className="inline-flex items-center hover:text-[#5b7eff] transition-colors">{t('categories.detail.breadcrumb.home')}</Link>
            <span className="text-gray-300" aria-hidden>/</span>
            <Link href="/categories" className="inline-flex items-center hover:text-[#5b7eff] transition-colors">{t('categories.detail.breadcrumb.categories')}</Link>
            <span className="text-gray-300" aria-hidden>/</span>
            <span className="text-gray-600 font-medium">{categoryName}</span>
          </nav>

          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            {category.icon || '📋'} {categoryName}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">
            {categoryName}
          </h1>
          <p className="text-gray-500 mt-2 text-lg">
            {t('categories.detail.subtitle')}
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Providers */}
        <section className="mb-12">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xl font-semibold text-[#111827]">
              {t('categories.detail.providers.title')} <span className="text-gray-500 font-normal">({providers.length})</span>
            </h2>
            {providers.length > 0 && (
              <Link
                href={`/providers?category=${params.slug}`}
                className="text-[#6c8aff] hover:text-[#5b7eff] text-sm transition-colors"
              >
                {t('categories.detail.providers.showAll')} →
              </Link>
            )}
          </div>

          {!providers.length ? (
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-8 shadow-sm text-center">
              <div className="w-14 h-14 rounded-2xl bg-[#6c8aff]/10 flex items-center justify-center mx-auto mb-4">
                <User size={28} className="text-[#6c8aff]" />
              </div>
              <h3 className="font-medium text-[#111827] mb-2">{t('categories.detail.providers.empty')}</h3>
              <p className="text-gray-600 mb-4">
                {t('categories.detail.providers.emptySubtitle')}
              </p>
              <Link
                href="/requests/new"
                className="inline-block bg-[#6c8aff] text-white px-6 py-2.5 rounded-xl hover:bg-[#5b7eff] transition-colors font-medium"
              >
                {t('categories.detail.providers.createRequest')}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {providers.map((provider: any) => (
                <ProviderCard
                  key={provider.id}
                  provider={provider}
                />
              ))}
            </div>
          )}
        </section>

        {/* Requests */}
        <section>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xl font-semibold text-[#111827]">
              {t('categories.detail.requests.title')} <span className="text-gray-500 font-normal">({requests.length})</span>
            </h2>
            {requests.length > 0 && (
              <Link
                href={`/requests?category=${params.slug}`}
                className="text-[#6c8aff] hover:text-[#5b7eff] text-sm transition-colors"
              >
                {t('categories.detail.requests.showAll')} →
              </Link>
            )}
          </div>

          {!requests.length ? (
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-8 shadow-sm text-center">
              <div className="w-14 h-14 rounded-2xl bg-[#6c8aff]/10 flex items-center justify-center mx-auto mb-4">
                <FileText size={28} className="text-[#6c8aff]" />
              </div>
              <h3 className="font-medium text-[#111827] mb-2">{t('categories.detail.requests.empty')}</h3>
              <p className="text-gray-600">
                {t('categories.detail.requests.emptySubtitle')}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {requests.map((request: any) => (
                <RequestCard
                  key={request.id}
                  request={request}
                />
              ))}
            </div>
          )}
        </section>

        {/* CTA */}
        <div className="mt-12 bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-8 shadow-sm text-center relative overflow-hidden">
          <div className="relative">
            <div className="w-14 h-14 rounded-2xl bg-[#6c8aff]/10 flex items-center justify-center mx-auto mb-4">
              <Star size={28} className="text-[#6c8aff]" />
            </div>
            <h3 className="text-xl font-semibold text-[#111827] mb-2">
              {t('categories.detail.cta.title')}
            </h3>
            <p className="text-gray-600 mb-5 max-w-md mx-auto">
              {t('categories.detail.cta.subtitle')}
            </p>
            <Link
              href="/become-provider"
              className="inline-block bg-[#6c8aff] text-white px-6 py-2.5 rounded-xl hover:bg-[#5b7eff] font-medium transition-colors"
            >
              {t('categories.detail.cta.button')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
