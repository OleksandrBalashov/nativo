'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { ProviderCard } from '@/components/cards/ProviderCard'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import type { ProviderWithUser } from '@/types/database'
import { useTranslation } from '@/lib/i18n'
import { useFavorites } from '@/hooks/useFavorites'
import { ListSkeleton } from '@/components/ui/skeleton'
import { Heart, ArrowLeft } from 'lucide-react'

interface FavoriteItem {
  provider_id: string;
  provider: ProviderWithUser;
}

export default function FavoritesPage() {
  const { t } = useTranslation()
  const router = useRouter()
  const supabase = createClient()
  const { isFavorite, loading: favLoading } = useFavorites()

  const [loading, setLoading] = useState(true)
  const [favorites, setFavorites] = useState<FavoriteItem[]>([])

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [])

  useEffect(() => {
    loadFavorites()
  }, [])

  async function loadFavorites() {
    try {
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }

      const res = await fetch('/api/favorites')
      if (!res.ok) {
        if (res.status === 401) {
          router.push('/login')
          return
        }
        throw new Error('Failed to load favorites')
      }

      const data = await res.json()
      setFavorites(data.favorites || [])
    } catch (error) {
      console.error('Error loading favorites:', error)
    } finally {
      setLoading(false)
    }
  }

  // Filter favorites based on current useFavorites hook state
  // When user clicks heart to unfavorite, the card disappears instantly
  const visibleFavorites = favLoading
    ? favorites
    : favorites.filter(f => isFavorite(f.provider_id))

  if (loading) {
    return (
      <div className="min-h-screen">
        <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
            <div className="h-6 w-32 bg-[#f3f4f6] rounded-full mb-4 animate-pulse" />
            <div className="h-10 w-64 bg-[#f3f4f6] rounded-xl animate-pulse" />
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <ListSkeleton count={4} type="provider" />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <div className="flex items-center gap-3 mb-6">
          <Link href="/profile" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors">
            <ArrowLeft size={16} />
            {t('common.back')}
          </Link>
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium border border-[#6c8aff]/12">
            <Heart size={16} className="mr-2" />
            {t('profile.favoritesProviders')}
          </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{t('profile.favoritesProviders')}</h1>
          <p className="text-gray-500 mt-2 text-lg">{t('favorites.emptySubtitle')}</p>
        </div>
      </div>

      {/* Main Content */}
      <div className="min-h-[50vh]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {visibleFavorites.length === 0 ? (
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl text-center py-12 px-6">
              <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gray-100 flex items-center justify-center">
                <Heart size={40} className="text-gray-600" />
              </div>
              <h3 className="text-xl font-semibold text-[#111827] mb-2">
                {t('favorites.empty')}
              </h3>
              <p className="text-gray-500 mb-6">
                {t('favorites.emptySubtitle')}
              </p>
              <Link href="/providers">
                <Button className="rounded-xl">{t('favorites.findProvider')}</Button>
              </Link>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {visibleFavorites.map((favorite) => (
                <div key={favorite.provider_id}>
                  <ProviderCard provider={favorite.provider} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
