'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { HelpCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { categoryImages, getCategoryName } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'
import { ListSkeleton } from '@/components/ui/skeleton'

export default function CategoriesPage() {
  const supabase = createClient()
  const { t, language } = useTranslation()
  const [categories, setCategories] = useState<any[]>([])
  const [countMap, setCountMap] = useState<Record<number, number>>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const { data: categoriesData } = await supabase
        .from('categories')
        .select('*')
        .is('parent_id', null)
        .eq('is_active', true)
        .order('sort_order')

      setCategories(categoriesData || [])

      const { data: providerCounts } = await supabase
        .from('providers')
        .select('category_id')
        .eq('is_active', true)

      const map = (providerCounts as any[] | null)?.reduce((acc: Record<number, number>, p: any) => {
        acc[p.category_id] = (acc[p.category_id] || 0) + 1
        return acc
      }, {}) || {}
      setCountMap(map)
      setLoading(false)
    }
    load()
  }, [])

  return (
    <div className="min-h-screen ">
      {/* Hero Header */}
      <div className="relative border-b border-gray-200 bg-white">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8 relative">
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            {t('categories.title')}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">
            {t('categories.title')}
          </h1>
          <p className="text-gray-500 mt-2 text-lg">
            {t('categories.notFoundSubtitle')}
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          <ListSkeleton count={8} type="category" />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {categories.map((category) => (
              <Link
                key={category.id}
                href={`/categories/${category.slug}`}
                className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl overflow-hidden shadow-sm hover:shadow-md hover:border-gray-300 hover:-translate-y-1 transition-all duration-500 group"
              >
                <div className="relative w-full h-40 overflow-hidden">
                  <Image
                    src={categoryImages[category.slug] || categoryImages.default}
                    alt={getCategoryName(category, language)}
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
                </div>
                <div className="p-4 text-center">
                  <h3 className="font-semibold text-[#111827] group-hover:text-[#6c8aff] transition-colors">
                    {getCategoryName(category, language)}
                  </h3>
                  <p className="text-sm text-gray-500 mt-1">
                    {t('categories.providerCount', { count: countMap[category.id] || 0 })}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* CTA Panel */}
        <div className="mt-8 bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-6 shadow-sm text-center">
          <div className="w-12 h-12 rounded-xl bg-[#6c8aff]/10 flex items-center justify-center mx-auto mb-3">
            <HelpCircle size={24} className="text-[#6c8aff]" />
          </div>
          <h3 className="font-medium text-[#111827] mb-2">
            {t('categories.notFound')}
          </h3>
          <p className="text-gray-600 mb-4">
            {t('categories.notFoundSubtitle')}
          </p>
          <Link
            href="/requests/new"
            className="inline-block bg-[#6c8aff] text-white px-6 py-2.5 rounded-xl hover:bg-[#5b7eff] transition-colors font-medium"
          >
            {t('categories.createRequest')}
          </Link>
        </div>
      </div>
    </div>
  )
}
