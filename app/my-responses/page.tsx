'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Badge } from '@/components/ui/badge'
import { useTranslation } from '@/lib/i18n'
import { getCategoryName } from '@/lib/utils'
import { MyRequestListSkeleton } from '@/components/ui/skeleton'
import { Send, CheckCircle2, Clock, XCircle, ArrowLeft } from 'lucide-react'

const statusVariants: Record<string, 'success' | 'info' | 'default' | 'danger'> = {
  open: 'success',
  in_progress: 'info',
  completed: 'default',
  cancelled: 'danger',
}

interface ResponseWithRequest {
  id: string
  request_id: string
  message: string
  price: number | null
  estimated_time: string | null
  is_accepted: boolean
  created_at: string
  request: {
    id: string
    title: string
    description: string
    city: string
    status: string
    budget_from: number | null
    budget_to: number | null
    created_at: string
    category: {
      name_uk: string
      name_ru: string
      name_de: string
      name_en: string
      slug: string
    }
    user: {
      full_name: string
      avatar_url: string | null
    }
  }
}

export default function MyResponsesPage() {
  const router = useRouter()
  const supabase = createClient()
  const { t, language } = useTranslation()

  const [loading, setLoading] = useState(true)
  const [responses, setResponses] = useState<ResponseWithRequest[]>([])

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [])

  useEffect(() => {
    loadMyResponses()
  }, [])

  async function loadMyResponses() {
    try {
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }

      // Get provider profile
      const { data: providerData } = await supabase
        .from('providers')
        .select('id')
        .eq('user_id', user.id)
        .single() as { data: { id: string } | null }

      if (!providerData) {
        setResponses([])
        setLoading(false)
        return
      }

      // Get all responses by this provider with request details
      const { data } = await supabase
        .from('responses')
        .select(`
          id,
          request_id,
          message,
          price,
          estimated_time,
          is_accepted,
          created_at,
          request:requests(
            id,
            title,
            description,
            city,
            status,
            budget_from,
            budget_to,
            created_at,
            category:categories(name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro, slug),
            user:users!requests_user_id_fkey(full_name, avatar_url)
          )
        `)
        .eq('provider_id', providerData.id)
        .order('created_at', { ascending: false })

      setResponses((data as any) || [])
    } catch (error) {
      console.error('Error loading responses:', error)
    } finally {
      setLoading(false)
    }
  }

  function getResponseStatusIcon(response: ResponseWithRequest) {
    if (response.is_accepted) {
      return <CheckCircle2 size={16} className="text-[#22c55e]" />
    }
    if (response.request?.status === 'cancelled') {
      return <XCircle size={16} className="text-red-400" />
    }
    if (response.request?.status === 'completed' && !response.is_accepted) {
      return <XCircle size={16} className="text-gray-400" />
    }
    return <Clock size={16} className="text-amber-400" />
  }

  function getResponseStatusText(response: ResponseWithRequest) {
    if (response.is_accepted) {
      return t('myResponses.accepted')
    }
    if (response.request?.status === 'cancelled') {
      return t('myResponses.requestCancelled')
    }
    if (response.request?.status === 'completed' && !response.is_accepted) {
      return t('myResponses.notSelected')
    }
    return t('myResponses.pending')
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
            <Send size={16} className="mr-2" />
            {t('myResponses.title')}
          </span>
          </div>
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{t('myResponses.title')}</h1>
            <p className="text-gray-500 mt-2 text-lg">{t('myResponses.subtitle')}</p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="min-h-[50vh]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="max-w-4xl">
            {responses.length === 0 ? (
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-8 text-center">
                <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gray-100 flex items-center justify-center">
                  <Send size={40} className="text-gray-600" />
                </div>
                <h2 className="text-lg font-medium text-[#111827] mb-2">{t('myResponses.empty')}</h2>
                <p className="text-gray-500 mb-4">
                  {t('myResponses.emptySubtitle')}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {responses.map((response) => (
                  <Link
                    key={response.id}
                    href={`/requests/${response.request_id}`}
                    className="block bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-4 hover:bg-white/88 hover:border-white/80 hover:shadow-glass-hover hover:-translate-y-1 transition-all duration-500"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <Badge variant={statusVariants[response.request?.status]}>
                            {t(`requests.status.${response.request?.status}`)}
                          </Badge>
                          <span className="text-sm text-gray-500">
                            {getCategoryName(response.request?.category, language)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                            {getResponseStatusIcon(response)}
                            {getResponseStatusText(response)}
                          </span>
                        </div>
                        <h3 className="font-medium text-[#111827] mb-1">{response.request?.title}</h3>
                        <p className="text-sm text-gray-500 line-clamp-2 mb-2">
                          {response.request?.description}
                        </p>

                        {/* My response info */}
                        <div className="bg-[#6c8aff]/5 border border-[#6c8aff]/10 rounded-xl px-3 py-2 mb-2">
                          <p className="text-xs text-[#5b7eff] font-medium mb-0.5">{t('myResponses.yourResponse')}</p>
                          <p className="text-sm text-gray-700 line-clamp-1">{response.message}</p>
                          <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                            {response.price && (
                              <span className="font-medium text-[#111827]">{response.price} EUR</span>
                            )}
                            {response.estimated_time && (
                              <span>{response.estimated_time}</span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-4 text-sm text-gray-500">
                          <span>{response.request?.city}</span>
                          {response.request?.budget_from && (
                            <span>
                              {response.request.budget_from}
                              {response.request.budget_to && `\u2013${response.request.budget_to}`} EUR
                            </span>
                          )}
                          <span className="text-xs">
                            {new Date(response.created_at).toLocaleDateString('uk-UA')}
                          </span>
                        </div>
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
