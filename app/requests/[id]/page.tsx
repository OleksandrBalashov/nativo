'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { FileText, ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { WriteReviewForm } from '@/components/WriteReviewForm'
import { LiveResponses } from '@/components/LiveResponses'
import { EscrowPayment } from '@/components/EscrowPayment'
import { EscrowStatus } from '@/components/EscrowStatus'
import { DisputeForm } from '@/components/DisputeForm'
import { VerifiedShield } from '@/components/VerifiedBadge'
import { useTranslation } from '@/lib/i18n'
import { getCategoryName } from '@/lib/utils'
import { useChat } from '@/components/providers/ChatProvider'
import { RequestDetailSkeleton } from '@/components/ui/skeleton'

const LANG_LABELS: Record<string, string> = {
  uk: 'Українська',
  ru: 'Русский',
  tr: 'Türkçe',
  ar: 'العربية',
  pl: 'Polski',
  ro: 'Română',
  de: 'Deutsch',
  en: 'English',
};

interface RequestWithDetails {
  id: string
  title: string
  description: string
  city: string
  address?: string
  budget_from?: number
  budget_to?: number
  deadline?: string
  status: string
  created_at: string
  user_id: string
  preferred_languages?: string[]
  user?: {
    full_name: string
    avatar_url?: string
  }
  category?: {
    name_uk: string
    name_ru?: string
    name_de?: string
    name_en?: string
    slug: string
  }
  responses?: ResponseWithProvider[]
}

interface ResponseWithProvider {
  id: string
  message: string
  price?: number
  estimated_time?: string
  is_accepted: boolean
  created_at: string
  provider: {
    id: string
    title: string
    user: {
      full_name: string
      avatar_url?: string
    }
  }
}

const statusVariants: Record<string, 'success' | 'info' | 'default' | 'danger'> = {
  open: 'success',
  in_progress: 'info',
  completed: 'default',
  cancelled: 'danger',
}

export default function RequestDetailPage() {
  const params = useParams()
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createClient()
  const { t, language } = useTranslation()
  const { openChat } = useChat()
  const isQuickView = searchParams.get('quick') === 'true'

  const statusLabels: Record<string, string> = {
    open: t('requests.status.open'),
    in_progress: t('requests.status.in_progress'),
    completed: t('requests.status.completed'),
    cancelled: t('requests.status.cancelled'),
  }

  const [loading, setLoading] = useState(true)
  const [request, setRequest] = useState<RequestWithDetails | null>(null)
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [myProvider, setMyProvider] = useState<any>(null)
  const [showResponseForm, setShowResponseForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [responseData, setResponseData] = useState({
    message: '',
    price: '',
    estimated_time: '',
  })
  const [cancelling, setCancelling] = useState(false)
  const [completing, setCompleting] = useState(false)
  const [showReviewForm, setShowReviewForm] = useState(false)
  const [hasReviewed, setHasReviewed] = useState(false)
  const [republishing, setRepublishing] = useState(false)
  // Escrow state
  const [showEscrowOption, setShowEscrowOption] = useState<{ responseId: string; providerId: string; price?: number } | null>(null)
  const [escrow, setEscrow] = useState<any>(null)
  const [showDisputeForm, setShowDisputeForm] = useState(false)

  useEffect(() => {
    loadRequest()
    loadCurrentUser()
    loadEscrow()
  }, [params.id])

  useEffect(() => {
    // Check if user already reviewed this request
    async function checkReview() {
      if (!currentUser || !request || request.status !== 'completed') return

      const acceptedResponse = request.responses?.find(r => r.is_accepted)
      if (!acceptedResponse) return

      const { data } = await supabase
        .from('reviews')
        .select('id')
        .eq('request_id', request.id)
        .eq('user_id', currentUser.id)
        .single()

      setHasReviewed(!!data)
    }
    checkReview()
  }, [currentUser, request])

  async function loadRequest() {
    try {
      const { data } = await supabase
        .from('requests')
        .select(`
          *,
          user:users!user_id(full_name, avatar_url),
          category:categories(name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro, slug),
          responses(
            *,
            provider:providers(
              id,
              title,
              user:users!user_id(full_name, avatar_url)
            )
          )
        `)
        .eq('id', params.id)
        .single()

      setRequest(data)
    } catch (error) {
      console.error('Error loading request:', error)
    } finally {
      setLoading(false)
    }
  }

  async function loadCurrentUser() {
    const { data: { user } } = await supabase.auth.getUser()
    setCurrentUser(user)

    if (user) {
      const { data: provider } = await supabase
        .from('providers')
        .select('*')
        .eq('user_id', user.id)
        .single()
      setMyProvider(provider)
    }
  }

  async function loadEscrow() {
    try {
      const { data } = await supabase
        .from('escrow_transactions')
        .select('*, disputes(*)')
        .eq('request_id', params.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (data) setEscrow(data)
    } catch {
      // Escrow table may not exist yet
    }
  }

  async function handleEscrowRelease() {
    if (!escrow) return
    try {
      const res = await fetch(`/api/escrow/${escrow.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'release' }),
      })
      if (res.ok) {
        const data = await res.json()
        setEscrow(data)
      }
    } catch (err) {
      console.error('Error releasing escrow:', err)
    }
  }

  async function handleEscrowCancel() {
    if (!escrow || !confirm(t('escrow.confirmCancel'))) return
    try {
      const res = await fetch(`/api/escrow/${escrow.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel' }),
      })
      if (res.ok) {
        const data = await res.json()
        setEscrow(data)
      }
    } catch (err) {
      console.error('Error cancelling escrow:', err)
    }
  }

  async function handleSubmitResponse(e: React.FormEvent) {
    e.preventDefault()
    if (!myProvider || !request) return

    setSubmitting(true)
    try {
      const res = await fetch('/api/responses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_id: request.id,
          message: responseData.message,
          price: responseData.price ? parseFloat(responseData.price) : null,
          estimated_time: responseData.estimated_time || null,
        }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || t('requests.detail.responseError'))
      }

      setShowResponseForm(false)
      setResponseData({ message: '', price: '', estimated_time: '' })
      loadRequest()
    } catch (error) {
      console.error('Error submitting response:', error)
      alert(t('requests.detail.responseError'))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleAcceptResponse(responseId: string, providerId: string, price?: number) {
    if (!request) return

    // Show escrow option before accepting
    setShowEscrowOption({ responseId, providerId, price })
  }

  async function acceptResponseDirectly(responseId: string) {
    try {
      const res = await fetch(`/api/responses/${responseId}/accept`, { method: 'POST' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || t('requests.detail.acceptError'))
      }

      const data = await res.json()
      setShowEscrowOption(null)
      loadRequest()
      if (data?.conversation_id) {
        openChat(data.conversation_id)
        return
      }
      alert(t('requests.detail.responseAccepted'))
    } catch (error) {
      console.error('Error accepting response:', error)
    }
  }

  async function startChat(providerId: string) {
    if (!currentUser || !request) return

    try {
      const res = await fetch('/api/conversations/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider_id: providerId,
          request_id: request.id,
        }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || t('requests.detail.chatError'))
      }

      const data = await res.json()
      if (data?.conversationId) {
        openChat(data.conversationId)
      }
    } catch (error) {
      console.error('Error starting chat:', error)
    }
  }

  async function handleCancelRequest() {
    if (!request || !confirm(t('requests.detail.cancelConfirm'))) return

    setCancelling(true)
    try {
      const res = await fetch(`/api/requests/${request.id}/cancel`, { method: 'POST' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || t('requests.detail.cancelError'))
      }
      loadRequest()
    } catch (error) {
      console.error('Error cancelling request:', error)
      alert(t('requests.detail.cancelError'))
    } finally {
      setCancelling(false)
    }
  }

  async function handleCompleteRequest() {
    if (!request || !confirm(t('requests.detail.completeConfirm'))) return

    setCompleting(true)
    try {
      const res = await fetch(`/api/requests/${request.id}/complete`, { method: 'POST' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || t('requests.detail.completeError'))
      }
      loadRequest()
      alert(t('requests.detail.completedSuccess'))
    } catch (error) {
      console.error('Error completing request:', error)
      alert(t('requests.detail.completeError'))
    } finally {
      setCompleting(false)
    }
  }

  async function handleRepublishRequest() {
    if (!request || !confirm(t('requests.detail.republishConfirm'))) return

    setRepublishing(true)
    try {
      const res = await fetch(`/api/requests/${request.id}/republish`, { method: 'POST' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || t('requests.detail.republishError'))
      }
      loadRequest()
      alert(t('requests.detail.republishedSuccess'))
    } catch (error) {
      console.error('Error republishing request:', error)
      alert(t('requests.detail.republishError'))
    } finally {
      setRepublishing(false)
    }
  }

  if (loading) {
    return <RequestDetailSkeleton />
  }

  if (!request) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#f3f4f6] border border-gray-200 flex items-center justify-center">
          <FileText size={32} className="text-gray-500" />
        </div>
        <h1 className="text-xl font-medium text-gray-900 mb-2">{t('requests.detail.notFound')}</h1>
        <p className="text-gray-500 text-sm mb-6">{t('requests.list.tryDifferent')}</p>
        <Button onClick={() => router.push('/requests')} className="bg-[#6c8aff] hover:bg-[#5b7eff] text-white font-medium text-sm rounded-xl">{t('requests.detail.backToList')}</Button>
      </div>
    )
  }

  const isOwner = currentUser?.id === request.user_id
  const hasResponded = request.responses?.some(
    (r) => r.provider?.id === myProvider?.id
  )
  const canRespond = myProvider && !isOwner && !hasResponded && request.status === 'open'

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <Link href="/requests" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors mb-4">
            <ArrowLeft size={16} />
            {t('common.back')}
          </Link>
          <div className="flex items-center gap-3 mb-4">
            <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium border border-[#6c8aff]/12">
              <FileText size={16} className="mr-2" />
              {t('requests.detail.customer')}
            </span>
            <Badge variant={statusVariants[request.status]}>
              {statusLabels[request.status]}
            </Badge>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{request.title}</h1>
          <p className="text-gray-500 mt-2 text-lg">
            {new Date(request.created_at).toLocaleDateString('uk-UA')}
            {request.category && (
              <> &middot; <Link href={`/categories/${request.category.slug}`} className="text-[#5b7eff] hover:text-[#6c8aff] transition-colors">{getCategoryName(request.category, language)}</Link></>
            )}
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Details Card */}
        <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-6 mb-6 shadow-glass">
          <p className="text-gray-600 whitespace-pre-wrap">{request.description}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mt-6 pt-4 border-t border-gray-100">
            <div>
              <span className="text-gray-500 text-sm">{t('requests.detail.city')}</span>
              <p className="font-medium text-[#111827]">{request.city}</p>
            </div>
            {request.budget_from && (
              <div>
                <span className="text-gray-500 text-sm">{t('requests.detail.budget')}</span>
                <p className="font-medium text-[#111827]">
                  {request.budget_from}
                  {request.budget_to && `–${request.budget_to}`} €
                </p>
              </div>
            )}
            {request.deadline && (
              <div>
                <span className="text-gray-500 text-sm">{t('requests.detail.deadline')}</span>
                <p className="font-medium text-[#111827]">
                  {new Date(request.deadline).toLocaleDateString('uk-UA')}
                </p>
              </div>
            )}
            {request.preferred_languages && request.preferred_languages.length > 0 && (
              <div className="sm:col-span-2">
                <span className="text-gray-500 text-sm">{t('requests.detail.preferredLanguages')}</span>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {request.preferred_languages.map((lang, i) => (
                    <span
                      key={lang}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#6c8aff]/8 text-[#5b7eff] text-sm rounded-xl border border-[#6c8aff]/15"
                    >
                      {LANG_LABELS[lang] || lang}
                      {request.preferred_languages!.length > 1 && (
                        <span className="text-xs text-[#6c8aff]/60">#{i + 1}</span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Author */}
          <div className="flex items-center gap-3 mt-6 pt-4 border-t border-gray-100">
            <Avatar
              src={request.user?.avatar_url}
              name={request.user?.full_name || 'User'}
              size="md"
            />
            <div>
              <p className="font-medium text-[#111827]">{request.user?.full_name || t('profile.user')}</p>
              <p className="text-sm text-gray-500">{t('requests.detail.customer')}</p>
            </div>
          </div>

          {/* Owner Actions */}
          {isOwner && (
            <div className="flex flex-wrap gap-3 mt-6 pt-4 border-t border-gray-100">
              {/* Edit button - only if no responses and status is open */}
              {request.status === 'open' && (!request.responses || request.responses.length === 0) && (
                <Link href={`/requests/${request.id}/edit`}>
                  <button className="px-4 py-2 bg-[#f3f4f6] text-gray-500 text-sm font-medium rounded-xl border border-gray-200 hover:border-gray-300 transition-colors">
                    {t('requests.detail.edit')}
                  </button>
                </Link>
              )}
              {request.status === 'in_progress' && (
                <Button
                  onClick={handleCompleteRequest}
                  isLoading={completing}
                  className="bg-[#22c55e] hover:bg-[#16a34a] text-white font-medium text-sm rounded-xl"
                >
                  {t('requests.detail.confirmCompletion')}
                </Button>
              )}
              {['open', 'in_progress'].includes(request.status) && (
                <button
                  onClick={handleCancelRequest}
                  disabled={cancelling}
                  className="px-4 py-2 text-red-400 text-sm font-medium rounded-xl border border-gray-200 hover:bg-red-500/10 transition-colors"
                >
                  {t('requests.detail.cancelRequest')}
                </button>
              )}
              {/* Republish button - only for cancelled or completed requests */}
              {['cancelled', 'completed'].includes(request.status) && (
                <Button
                  onClick={handleRepublishRequest}
                  isLoading={republishing}
                  className="bg-[#6c8aff] hover:bg-[#5b7eff] text-white font-medium text-sm rounded-xl"
                >
                  {t('requests.detail.republish')}
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Response Form */}
        {canRespond && (
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-6 mb-6 shadow-glass">
            {showResponseForm ? (
              <form onSubmit={handleSubmitResponse} className="space-y-4">
                <h3 className="font-medium text-[#111827]">{t('requests.detail.yourOffer')}</h3>

                <div>
                  <label className="block text-sm font-medium text-gray-500 mb-1.5">{t('requests.detail.messageLabel')}</label>
                  <Textarea
                    value={responseData.message}
                    onChange={(e) => setResponseData({ ...responseData, message: e.target.value })}
                    placeholder={t('requests.detail.messagePlaceholder')}
                    required
                    rows={4}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1.5">{t('requests.detail.price')}</label>
                    <Input
                      type="number"
                      value={responseData.price}
                      onChange={(e) => setResponseData({ ...responseData, price: e.target.value })}
                      placeholder="100"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1.5">{t('requests.detail.estimatedTime')}</label>
                    <Input
                      value={responseData.estimated_time}
                      onChange={(e) => setResponseData({ ...responseData, estimated_time: e.target.value })}
                      placeholder={t('requests.detail.timePlaceholder')}
                    />
                  </div>
                </div>

                <div className="flex gap-3">
                  <Button type="submit" isLoading={submitting} className="bg-[#6c8aff] hover:bg-[#5b7eff] text-white font-medium text-sm rounded-xl">
                    {t('requests.detail.submitOffer')}
                  </Button>
                  <button
                    type="button"
                    onClick={() => setShowResponseForm(false)}
                    className="px-4 py-2 bg-[#f3f4f6] text-gray-500 text-sm font-medium rounded-xl border border-gray-200 hover:border-gray-300 transition-colors"
                  >
                    {t('common.cancel')}
                  </button>
                </div>
              </form>
            ) : (
              <div className="text-center">
                <button
                  onClick={() => setShowResponseForm(true)}
                  className="px-6 py-2.5 bg-[#6c8aff] text-white text-sm font-medium rounded-xl hover:bg-[#5b7eff] transition-colors"
                >
                  {t('requests.detail.respondToRequest')}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Responses — only show when there are responses */}
        {request.responses && request.responses.length > 0 && (
        <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-6 shadow-glass">
          <h2 className="font-medium text-gray-900 mb-4">
            {t('requests.detail.responsesCount').replace('{count}', String(request.responses.length))}
          </h2>

          <div className="space-y-4">
              {request.responses.map((response) => (
                <div
                  key={response.id}
                  className={`border rounded-xl p-4 ${
                    response.is_accepted ? 'border-[#22c55e]/20 bg-[#22c55e]/5' : 'border-gray-200 bg-[#f3f4f6]/50'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <Link
                      href={`/providers/${response.provider?.id}`}
                      className="flex items-center gap-3"
                    >
                      <Avatar
                        src={response.provider?.user?.avatar_url}
                        name={response.provider?.user?.full_name || 'Provider'}
                        size="md"
                      />
                      <div>
                        <p className="font-medium text-gray-900 hover:text-[#5b7eff] transition-colors">
                          {response.provider?.user?.full_name}
                        </p>
                        <p className="text-sm text-gray-500">
                          {response.provider?.title}
                        </p>
                      </div>
                    </Link>
                    {response.is_accepted && (
                      <Badge variant="success">{t('requests.detail.accepted')}</Badge>
                    )}
                  </div>

                  <p className="mt-3 text-gray-500">{response.message}</p>

                  <div className="flex items-center gap-4 mt-3 text-sm">
                    {response.price && (
                      <span className="font-medium text-[#22c55e]">
                        {response.price} €
                      </span>
                    )}
                    {response.estimated_time && (
                      <span className="text-gray-500">
                        {response.estimated_time}
                      </span>
                    )}
                    <span className="text-gray-500">
                      {new Date(response.created_at).toLocaleDateString('uk-UA')}
                    </span>
                  </div>

                  {isOwner && request.status === 'open' && !response.is_accepted && (
                    <div className="flex gap-2 mt-4">
                      <button
                        onClick={() => handleAcceptResponse(response.id, response.provider?.id, response.price)}
                        className="px-4 py-1.5 bg-[#6c8aff] text-white text-sm font-medium rounded-xl hover:bg-[#5b7eff] transition-colors"
                      >
                        {t('requests.detail.acceptOffer')}
                      </button>
                      <button
                        onClick={() => startChat(response.provider?.id)}
                        className="px-4 py-1.5 bg-[#f3f4f6] text-gray-500 text-sm font-medium rounded-xl border border-gray-200 hover:border-gray-300 transition-colors"
                      >
                        {t('requests.detail.sendMessage')}
                      </button>
                    </div>
                  )}

                  {response.is_accepted && (
                    <button
                      onClick={() => startChat(response.provider?.id)}
                      className="mt-4 px-4 py-1.5 bg-[#6c8aff] text-white text-sm font-medium rounded-xl hover:bg-[#5b7eff] transition-colors"
                    >
                      {t('requests.detail.openChat')}
                    </button>
                  )}
                </div>
              ))}
            </div>
        </div>
        )}

        {/* Escrow Payment Option */}
        {showEscrowOption && (
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-6 mb-6 shadow-glass">
            <EscrowPayment
              requestId={request.id}
              responseId={showEscrowOption.responseId}
              providerId={showEscrowOption.providerId}
              suggestedAmount={showEscrowOption.price}
              onSuccess={(escrowId) => {
                acceptResponseDirectly(showEscrowOption.responseId)
                loadEscrow()
              }}
              onSkip={() => acceptResponseDirectly(showEscrowOption.responseId)}
              onCancel={() => setShowEscrowOption(null)}
            />
          </div>
        )}

        {/* Escrow Status */}
        {escrow && (
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-6 mb-6 shadow-glass">
            <EscrowStatus
              escrow={escrow}
              isClient={currentUser?.id === escrow.client_id}
              onRelease={escrow.status === 'funded' && currentUser?.id === escrow.client_id ? handleEscrowRelease : undefined}
              onDispute={escrow.status === 'funded' ? () => setShowDisputeForm(true) : undefined}
              onCancel={escrow.status === 'funded' && currentUser?.id === escrow.client_id ? handleEscrowCancel : undefined}
            />

            {showDisputeForm && escrow.status === 'funded' && (
              <div className="mt-4">
                <DisputeForm
                  escrowId={escrow.id}
                  onSuccess={() => {
                    setShowDisputeForm(false)
                    loadEscrow()
                  }}
                  onCancel={() => setShowDisputeForm(false)}
                />
              </div>
            )}
          </div>
        )}

        {/* Live Responses for Quick Requests */}
        {isQuickView && isOwner && request.status === 'open' && (
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-6 mt-6 shadow-glass">
            <LiveResponses requestId={request.id} />
          </div>
        )}

        {/* Review Section - Show after completion for request owner */}
        {isOwner && request.status === 'completed' && (() => {
          const acceptedResponse = request.responses?.find(r => r.is_accepted)
          if (!acceptedResponse) return null

          if (hasReviewed) {
            return (
              <div className="bg-[#22c55e]/10 rounded-2xl border border-[#22c55e]/15 p-6 mt-6 text-center">
                <p className="text-[#22c55e]">
                  {t('requests.detail.alreadyReviewed')}
                </p>
                <Link
                  href={`/providers/${acceptedResponse.provider?.id}`}
                  className="text-[#5b7eff] hover:text-[#6c8aff] text-sm mt-2 inline-block transition-colors"
                >
                  {t('requests.detail.viewProviderProfile')}
                </Link>
              </div>
            )
          }

          return (
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-6 mt-6 shadow-glass">
              <h2 className="font-medium text-gray-900 mb-4">
                {t('requests.detail.writeReview')}
              </h2>

              {showReviewForm ? (
                <WriteReviewForm
                  providerId={acceptedResponse.provider?.id}
                  requestId={request.id}
                  userId={currentUser?.id}
                  onSuccess={() => {
                    setShowReviewForm(false)
                    setHasReviewed(true)
                    alert(t('requests.detail.reviewThanks'))
                  }}
                  onCancel={() => setShowReviewForm(false)}
                />
              ) : (
                <div className="text-center py-4">
                  <p className="text-gray-500 mb-4">
                    {t('requests.detail.orderCompleted')}{' '}
                    <span className="font-medium text-gray-900">{acceptedResponse.provider?.user?.full_name}</span>
                  </p>
                  <button
                    onClick={() => setShowReviewForm(true)}
                    className="px-6 py-2.5 bg-[#6c8aff] text-white text-sm font-medium rounded-xl hover:bg-[#5b7eff] transition-colors"
                  >
                    {t('requests.detail.writeReviewBtn')}
                  </button>
                </div>
              )}
            </div>
          )
        })()}
      </div>
    </div>
  )
}
