'use client'

import { useState, useRef, useEffect } from 'react'
import { Sparkles, X, Send, Star, MapPin, FileText, ExternalLink, CheckCircle2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslation } from '@/lib/i18n'
import { useAIConcierge, type ConciergeMessage, type ChatAction } from '@/hooks/useAIConcierge'
import { useChatOptional } from '@/components/providers/ChatProvider'
import { createClient } from '@/lib/supabase/client'

export function AIConcierge() {
  const { t } = useTranslation()
  const router = useRouter()
  const chat = useChatOptional()
  const [isOpen, setIsOpen] = useState(false)
  const [input, setInput] = useState('')
  const [enabled, setEnabled] = useState(true)
  const { messages, loading, wizardStep, draft, sendMessage, handleAction, clearMessages } = useAIConcierge()
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Check DB for conciergeEnabled setting on mount (client-side source of truth)
  useEffect(() => {
    const supabase = createClient()
    supabase
      .from('settings' as any)
      .select('value')
      .eq('key', 'conciergeEnabled')
      .single()
      .then(({ data }: { data: { value: string } | null }) => {
        if (data?.value === 'false') setEnabled(false)
      })
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    if (isOpen) inputRef.current?.focus()
  }, [isOpen])

  // Pre-fill the input field when the wizard advances to a step with pre-filled data
  // so the send button is enabled and the user can confirm or edit the suggestion
  useEffect(() => {
    if (wizardStep === 'title') {
      setInput(draft?.title || '')
    } else if (wizardStep === 'city') {
      setInput(draft?.city || '')
    } else if (wizardStep === 'description') {
      setInput(draft?.description?.slice(0, 200) || '')
    } else {
      setInput('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wizardStep])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const text = input.trim()
    if (!text || loading) return
    setInput('')
    sendMessage(text)
  }

  const onActionClick = (action: ChatAction) => {
    if (action.type === 'link' && action.payload?.url) {
      setIsOpen(false)
      router.push(action.payload.url)
      return
    }
    handleAction(action)
  }

  const getPlaceholder = (): string => {
    switch (wizardStep) {
      case 'title': return t('concierge.wizard.titlePlaceholder')
      case 'category': return t('concierge.wizard.categoryPlaceholder')
      case 'city': return t('concierge.wizard.cityPlaceholder')
      case 'budget': return t('concierge.wizard.budgetPlaceholder')
      case 'description': return t('concierge.wizard.descriptionPlaceholder')
      default: return t('concierge.placeholder')
    }
  }

  const isInWizard = wizardStep !== 'idle' && wizardStep !== 'done'

  if (!enabled) return null

  return (
    <>
      {/* Floating button */}
      {!isOpen && !chat?.isWidgetOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-50 w-14 h-14 bg-gradient-to-b from-[#7b94ff] to-[#6c8aff] text-white rounded-full transition-all hover:scale-105 hover:-translate-y-0.5 flex items-center justify-center border border-white/20 shadow-[0_6px_24px_rgba(108,138,255,0.4),inset_0_1px_0_rgba(255,255,255,0.3)]"
          aria-label={t('concierge.title')}
        >
          <Sparkles size={24} />
        </button>
      )}

      {/* Chat window */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 z-50 w-[380px] max-w-[calc(100vw-2rem)] h-[520px] max-h-[calc(100vh-4rem)] bg-white/88 backdrop-blur-2xl rounded-2xl border border-white/65 flex flex-col overflow-hidden shadow-[0_16px_56px_rgba(108,138,255,0.18),0_4px_16px_rgba(0,0,0,0.06),inset_0_1px_0_rgba(255,255,255,0.9)]">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-[#6c8aff] text-white">
            <div className="flex items-center gap-2">
              <Sparkles size={18} />
              <span className="font-semibold">{t('concierge.title')}</span>
            </div>
            <button onClick={() => setIsOpen(false)} className="hover:bg-white/20 rounded-lg p-1 transition-colors">
              <X size={18} />
            </button>
          </div>

          {/* Wizard step indicator */}
          {isInWizard && (
            <div className="px-4 py-2 bg-[#6c8aff]/8 backdrop-blur-sm border-b border-[#6c8aff]/15 flex items-center gap-2">
              <FileText size={14} className="text-[#6c8aff]" />
              <span className="text-xs font-medium text-[#6c8aff]">
                {t('concierge.createRequest')}
              </span>
              <div className="flex-1" />
              <button
                onClick={() => onActionClick({ type: 'step_button', label: '', payload: { step: 'idle' } })}
                className="text-xs text-gray-400 hover:text-gray-600"
              >
                {t('concierge.wizard.cancel')}
              </button>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 && (
              <div className="text-center text-gray-500 text-sm py-8">
                <Sparkles size={32} className="mx-auto mb-3 text-[#6c8aff]" />
                <p className="font-medium text-[#111827] mb-1">{t('concierge.welcome')}</p>
                <p>{t('concierge.hint')}</p>
              </div>
            )}

            {messages.map((msg, i) => (
              <div key={i}>
                {/* Message bubble */}
                <div className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-b from-[#7b94ff] to-[#6c8aff] text-white rounded-br-sm border border-white/20 shadow-[0_2px_8px_rgba(108,138,255,0.25),inset_0_1px_0_rgba(255,255,255,0.2)]'
                        : 'bg-white/75 backdrop-blur-sm text-gray-900 rounded-bl-sm border border-white/60 shadow-[0_1px_4px_rgba(0,0,0,0.04),inset_0_1px_0_rgba(255,255,255,0.85)]'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>
                </div>

                {/* Provider cards */}
                {msg.providers && msg.providers.length > 0 && (
                  <div className="mt-2 flex flex-col gap-3">
                    {msg.providers.slice(0, 3).map(p => (
                      <Link key={p.id} href={`/providers/${p.id}`} onClick={() => setIsOpen(false)} className="block">
                        <div className="bg-white/80 backdrop-blur-md border border-white/60 rounded-xl p-3 shadow-[0_2px_8px_rgba(108,138,255,0.06),inset_0_1px_0_rgba(255,255,255,0.85)] hover:border-[#6c8aff]/40 hover:bg-white/90 transition-all duration-200">
                          <div className="font-medium text-sm text-[#111827]">{p.name}</div>
                          <div className="text-xs text-gray-500 line-clamp-1">{p.title}</div>
                          <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                            <span className="flex items-center gap-0.5">
                              <Star size={10} className="text-amber-400 fill-amber-400" />
                              {p.rating.toFixed(1)} ({p.reviews_count})
                            </span>
                            <span className="flex items-center gap-0.5">
                              <MapPin size={10} />
                              {p.city}
                            </span>
                            {p.price_from && <span>{p.price_from}€+</span>}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}

                {/* Confirmation card */}
                {msg.requestFormStep === 'confirm' && msg.requestFormData && (
                  <div className="mt-2 bg-white/80 backdrop-blur-md border border-white/60 rounded-xl p-3 space-y-2 shadow-[0_2px_8px_rgba(108,138,255,0.06),inset_0_1px_0_rgba(255,255,255,0.85)]">
                    <div className="font-medium text-sm text-[#111827]">{msg.requestFormData.title}</div>
                    {msg.requestFormData.category_name && (
                      <div className="text-xs text-gray-500">
                        {t('concierge.wizard.fieldCategory')}: {msg.requestFormData.category_name}
                      </div>
                    )}
                    <div className="text-xs text-gray-500">
                      {t('concierge.wizard.fieldCity')}: {msg.requestFormData.city}
                    </div>
                    {(msg.requestFormData.budget_from || msg.requestFormData.budget_to) && (
                      <div className="text-xs text-gray-500">
                        {t('concierge.wizard.fieldBudget')}: {msg.requestFormData.budget_from || 0}–{msg.requestFormData.budget_to}€
                      </div>
                    )}
                    <div className="text-xs text-gray-600 line-clamp-3">{msg.requestFormData.description}</div>
                  </div>
                )}

                {/* Action buttons */}
                {msg.actions && msg.actions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {msg.actions.map((action, j) => (
                      <button
                        key={j}
                        onClick={() => onActionClick(action)}
                        disabled={loading}
                        className={`text-xs px-3 py-1.5 rounded-full border transition-all disabled:opacity-50 ${
                          action.type === 'create_request'
                            ? 'bg-gradient-to-b from-[#7b94ff] to-[#6c8aff] text-white hover:from-[#6c8aff] hover:to-[#5b7eff] border-white/20 font-medium shadow-[0_2px_8px_rgba(108,138,255,0.28),inset_0_1px_0_rgba(255,255,255,0.25)]'
                            : action.type === 'category_chip'
                            ? 'border-[#6c8aff]/40 text-[#6c8aff] hover:bg-[#6c8aff] hover:text-white bg-white/70 backdrop-blur-sm'
                            : action.type === 'link'
                            ? 'border-emerald-300/60 text-emerald-700 hover:bg-emerald-50/80 bg-white/70 backdrop-blur-sm flex items-center gap-1'
                            : action.type === 'step_button' && action.payload?.step === 'done'
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700 border-emerald-500/30 font-medium shadow-[0_2px_8px_rgba(34,197,94,0.28)]'
                            : 'border-white/60 text-gray-600 hover:bg-white/80 bg-white/70 backdrop-blur-sm'
                        }`}
                      >
                        {action.type === 'link' && <ExternalLink size={10} />}
                        {action.type === 'step_button' && action.payload?.step === 'done' && <CheckCircle2 size={12} />}
                        {action.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-white/70 backdrop-blur-sm border border-white/60 rounded-2xl rounded-bl-sm px-3 py-2 flex gap-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                  <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="border-t border-white/50 bg-white/30 p-3 flex gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder={getPlaceholder()}
              className="flex-1 bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-3 py-2 text-sm text-[#111827] placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#6c8aff]/40 focus:bg-white/88 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] transition-all"
              disabled={loading || wizardStep === 'confirm' || wizardStep === 'publishing'}
            />
            <button
              type="submit"
              disabled={loading || !input.trim() || wizardStep === 'confirm' || wizardStep === 'publishing'}
              className="bg-gradient-to-b from-[#7b94ff] to-[#6c8aff] text-white rounded-xl px-3 py-2 hover:from-[#6c8aff] hover:to-[#5b7eff] transition-all disabled:opacity-50 border border-white/20 shadow-[0_2px_8px_rgba(108,138,255,0.3),inset_0_1px_0_rgba(255,255,255,0.25)]"
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      )}
    </>
  )
}
