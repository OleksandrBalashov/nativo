'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useTranslation } from '@/lib/i18n'
import { getCategoryName } from '@/lib/utils'
import type { Request } from '@/types/database'
import { MyRequestListSkeleton } from '@/components/ui/skeleton'
import { FileText, ArrowLeft } from 'lucide-react'

const statusVariants: Record<string, 'success' | 'info' | 'default' | 'danger'> = {
  open: 'success',
  in_progress: 'info',
  completed: 'default',
  cancelled: 'danger',
}

export default function MyRequestsPage() {
  const router = useRouter()
  const supabase = createClient()
  const { t, language } = useTranslation()

  const [loading, setLoading] = useState(true)
  const [requests, setRequests] = useState<Request[]>([])

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [])

  useEffect(() => {
    loadRequests()
  }, [])

  async function loadRequests() {
    try {
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }

      const { data } = await supabase
        .from('requests')
        .select(`
          *,
          category:categories(name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro, slug),
          responses:responses(count)
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      setRequests(data || [])
    } catch (error) {
      console.error('Error loading requests:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <MyRequestListSkeleton />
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
            <FileText size={16} className="mr-2" />
            {t('myRequests.title')}
          </span>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{t('myRequests.title')}</h1>
              <p className="text-gray-500 mt-2 text-lg">{t('myRequests.emptySubtitle')}</p>
            </div>
            <Button onClick={() => router.push('/requests/new')} className="rounded-xl">
              {t('myRequests.newRequest')}
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="min-h-[50vh]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="max-w-4xl">
            {requests.length === 0 ? (
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-8 text-center">
                <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gray-100 flex items-center justify-center">
                  <FileText size={40} className="text-gray-600" />
                </div>
                <h2 className="text-lg font-medium text-[#111827] mb-2">{t('myRequests.empty')}</h2>
                <p className="text-gray-500 mb-4">
                  {t('myRequests.emptySubtitle')}
                </p>
                <Button onClick={() => router.push('/requests/new')} className="rounded-xl">
                  {t('myRequests.createRequest')}
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {requests.map((request) => (
                  <Link
                    key={request.id}
                    href={`/requests/${request.id}`}
                    className="block bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-4 hover:bg-white/88 hover:border-white/80 hover:shadow-glass-hover hover:-translate-y-1 transition-all duration-500"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant={statusVariants[request.status]}>
                            {t(`requests.status.${request.status}`)}
                          </Badge>
                          <span className="text-sm text-gray-500">
                            {getCategoryName((request as any).category, language)}
                          </span>
                        </div>
                        <h3 className="font-medium text-[#111827] mb-1">{request.title}</h3>
                        <p className="text-sm text-gray-500 line-clamp-2">
                          {request.description}
                        </p>
                        <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
                          <span>{request.city}</span>
                          {request.budget_from && (
                            <span>
                              {request.budget_from}
                              {request.budget_to && `\u2013${request.budget_to}`} EUR
                            </span>
                          )}
                          <span>
                            {t('myRequests.responsesCount').replace('{count}', String(request.responses_count || 0))}
                          </span>
                        </div>
                      </div>
                      <div className="text-right text-sm text-gray-600">
                        {new Date(request.created_at).toLocaleDateString('uk-UA')}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
