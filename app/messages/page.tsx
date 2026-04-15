'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { useTranslation } from '@/lib/i18n'
import { uk, de, ru, enUS } from 'date-fns/locale'
import { MessageIcon } from '@/components/icons/CategoryIcons'
import { ConversationListSkeleton } from '@/components/ui/skeleton'
import { MessageCircle, FileText, Loader2, Archive, Undo2, ArrowLeft } from 'lucide-react'

interface ConversationWithDetails {
  id: string
  participant_1: string
  participant_2: string
  last_message: string | null
  last_message_at: string | null
  unread_count: number
  created_at: string
  request?: {
    title: string
  }
  other_user?: {
    id: string
    full_name: string
    avatar_url?: string
  }
}

export default function MessagesPage() {
  const router = useRouter()
  const supabase = createClient()
  const { t, language } = useTranslation()

  const [loading, setLoading] = useState(true)
  const [conversations, setConversations] = useState<ConversationWithDetails[]>([])
  const [tab, setTab] = useState<'active' | 'archived'>('active')
  const [archivingId, setArchivingId] = useState<string | null>(null)

  useEffect(() => {
    loadConversations()
  }, [tab])

  async function loadConversations() {
    setLoading(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }

      const params = tab === 'archived' ? '?archived=true' : ''
      const res = await fetch(`/api/conversations/list${params}`)
      if (!res.ok) {
        if (res.status === 401) {
          router.push('/login')
          return
        }
        throw new Error('Failed to load conversations')
      }
      const data = await res.json()
      setConversations(data?.conversations || [])
    } catch (error) {
      console.error('Error loading conversations:', error)
    } finally {
      setLoading(false)
    }
  }

  async function handleArchive(conversationId: string, archive: boolean) {
    setArchivingId(conversationId)
    try {
      const res = await fetch(`/api/conversations/${conversationId}/archive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived: archive }),
      })
      if (res.ok) {
        setConversations((prev) => prev.filter((c) => c.id !== conversationId))
      }
    } catch (error) {
      console.error('Error archiving conversation:', error)
    } finally {
      setArchivingId(null)
    }
  }

  if (loading) {
    return <ConversationListSkeleton />
  }

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <button
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors mb-4"
          >
            <ArrowLeft size={16} />
            {t('common.back')}
          </button>
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            <MessageCircle size={16} className="mr-2" />
            {t('messages.title')}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{t('messages.title')}</h1>
          <p className="text-gray-500 mt-2 text-lg">
            {tab === 'active' ? t('messages.activeChats') : t('messages.archivedChats')}
          </p>
        </div>
      </div>

      {/* Main Content */}
      <div className="min-h-[50vh]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="max-w-4xl mx-auto">
            {/* Tabs */}
            <div className="flex gap-2 mb-6">
              <button
                onClick={() => setTab('active')}
                className={`px-4 py-2 text-sm font-medium rounded-xl transition-all ${
                  tab === 'active'
                    ? 'bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15'
                    : 'bg-white/65 backdrop-blur-md text-gray-500 border border-white/60 hover:bg-white/85 hover:text-gray-700'
                }`}
              >
                {t('messages.activeChats')}
              </button>
              <button
                onClick={() => setTab('archived')}
                className={`px-4 py-2 text-sm font-medium rounded-xl transition-all ${
                  tab === 'archived'
                    ? 'bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15'
                    : 'bg-white/65 backdrop-blur-md text-gray-500 border border-white/60 hover:bg-white/85 hover:text-gray-700'
                }`}
              >
                {t('messages.archivedChats')}
              </button>
            </div>

            {conversations.length === 0 ? (
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 sm:p-12 text-center">
                <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gray-100 flex items-center justify-center">
                  <MessageIcon className="text-gray-600" size={40} />
                </div>
                <h2 className="text-xl font-semibold text-[#111827] mb-2">
                  {tab === 'active' ? t('messages.noMessages') : t('messages.noArchivedChats')}
                </h2>
                <p className="text-gray-500 max-w-md mx-auto">
                  {tab === 'active'
                    ? t('messages.noMessagesDesc')
                    : t('messages.noArchivedDesc')}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {conversations.map((conv) => (
                  <div
                    key={conv.id}
                    className={`group rounded-2xl border shadow-sm transition-all duration-500 hover:-translate-y-1 ${
                      conv.unread_count > 0
                        ? 'bg-white border-[#6c8aff]/20 hover:border-[#6c8aff]/40 hover:shadow-md'
                        : 'bg-white/75 border-white/65 hover:bg-white/88 hover:border-white/80 hover:shadow-glass'
                    }`}
                  >
                    <div className="flex items-center relative">
                      <Link
                        href={`/messages/${conv.id}`}
                        className="flex items-center gap-4 p-5 flex-1 min-w-0 relative z-10"
                      >
                        <div className="relative">
                          <Avatar
                            src={conv.other_user?.avatar_url}
                            name={conv.other_user?.full_name || 'User'}
                            size="lg"
                          />
                          {conv.unread_count > 0 && (
                            <div className="absolute -top-1 -right-1 w-6 h-6 bg-[#6c8aff] text-white text-xs font-bold rounded-full flex items-center justify-center">
                              {conv.unread_count > 9 ? '9+' : conv.unread_count}
                            </div>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <p className={`truncate transition-colors ${
                              conv.unread_count > 0 ? 'font-bold text-[#111827]' : 'font-semibold text-gray-600'
                            }`}>
                              {conv.other_user?.full_name || t('messages.defaultUser')}
                            </p>
                            {conv.last_message_at && (
                              <span className="text-xs text-gray-600 shrink-0 font-medium">
                                {formatTime(conv.last_message_at, language, t)}
                              </span>
                            )}
                          </div>

                          {conv.request && (
                            <div className="flex items-center gap-1.5 mb-1">
                              <FileText size={14} className="text-[#5b7eff] shrink-0" />
                              <p className="text-xs text-[#5b7eff] font-medium truncate">
                                {conv.request.title}
                              </p>
                            </div>
                          )}

                          <p className={`text-sm truncate leading-relaxed ${conv.unread_count > 0 ? 'text-[#111827] font-medium' : 'text-gray-500'}`}>
                            {conv.last_message || t('messages.noNewMessages')}
                          </p>
                        </div>
                      </Link>

                      {/* Archive/Unarchive button */}
                      <button
                        onClick={() => handleArchive(conv.id, tab === 'active')}
                        disabled={archivingId === conv.id}
                        className="p-4 mr-3 text-gray-600 hover:text-gray-500 hover:bg-gray-100 rounded-xl transition-all shrink-0 disabled:opacity-50 relative z-10"
                        title={tab === 'active' ? t('messages.archive') : t('messages.unarchive')}
                      >
                        {archivingId === conv.id ? (
                          <Loader2 size={20} className="animate-spin" />
                        ) : tab === 'active' ? (
                          <Archive size={20} />
                        ) : (
                          <Undo2 size={20} />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

const locales = { uk, de, ru, en: enUS } as const

function formatTime(dateStr: string, language: string, t: (key: string) => string): string {
  const date = new Date(dateStr)
  const now = new Date()
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24))
  const locale = locales[language as keyof typeof locales]
  const localeCode = language === 'en' ? 'en-US' : language === 'de' ? 'de-DE' : language === 'ru' ? 'ru-RU' : 'uk-UA'

  if (diffDays === 0) {
    return date.toLocaleTimeString(localeCode, { hour: '2-digit', minute: '2-digit' })
  } else if (diffDays === 1) {
    return t('common.yesterday')
  } else if (diffDays < 7) {
    return date.toLocaleDateString(localeCode, { weekday: 'short' })
  } else {
    return date.toLocaleDateString(localeCode, { day: 'numeric', month: 'short' })
  }
}
