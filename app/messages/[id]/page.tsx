'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { ImageUpload } from '@/components/ui/image-upload'
import { initSoundOnInteraction } from '@/lib/sounds'
import { useTranslation } from '@/lib/i18n'
import { useChatRealtime } from '@/hooks/useChatRealtime'
import { useChatMessages } from '@/hooks/useChatMessages'
import { ChatMessageList } from '@/components/chat/ChatMessageList'
import { MessageIcon } from '@/components/icons/CategoryIcons'
import { useUnreadCount } from '@/components/providers/UnreadCountProvider'
import { ChatLoadingSkeleton } from '@/components/ui/skeleton'
import type { ChatMessage } from '@/hooks/useChatRealtime'
import { ChevronLeft, FileText, X, ImageIcon, Loader2, Send } from 'lucide-react'

interface Conversation {
  id: string
  participant_1: string
  participant_2: string
  request?: {
    id: string
    title: string
  }
  other_user?: {
    id: string
    full_name: string
    avatar_url?: string
  }
}

export default function ChatPage() {
  const params = useParams()
  const router = useRouter()
  const supabase = createClient()
  const { t } = useTranslation()

  const [conversation, setConversation] = useState<Conversation | null>(null)
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [pendingImages, setPendingImages] = useState<string[]>([])
  const [showImageUpload, setShowImageUpload] = useState(false)
  const [isOtherTyping, setIsOtherTyping] = useState(false)
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null)
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null)
  const [newMessage, setNewMessage] = useState('')
  const [pageLoading, setPageLoading] = useState(true)
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const isFirstLoad = useRef(true)
  const { refreshMessages } = useUnreadCount()

  const {
    messages,
    loading: messagesLoading,
    sending,
    loadMessages,
    addMessage,
    sendMessage,
    editMessage,
    deleteMessage,
  } = useChatMessages()

  // Handle typing indicator timeout
  const handleTyping = useCallback((userId: string) => {
    setIsOtherTyping(true)
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    typingTimeoutRef.current = setTimeout(() => setIsOtherTyping(false), 3000)
  }, [])

  // Realtime subscription
  const { sendTypingIndicator } = useChatRealtime({
    conversationId: conversation?.id ?? null,
    currentUserId,
    onNewMessage: (msg) => {
      addMessage(msg)
      setIsOtherTyping(false)
      // Mark as read and update header badge
      if (params.id) {
        fetch(`/api/conversations/${params.id}/read`, { method: 'POST' })
          .then(() => refreshMessages())
          .catch(() => {})
      }
    },
    onTyping: handleTyping,
  })

  useEffect(() => {
    loadChat()
    initSoundOnInteraction()
  }, [params.id])

  // Auto-scroll to bottom on initial load (instant) and on every new message (smooth)
  useEffect(() => {
    if (messages.length === 0) return
    messagesEndRef.current?.scrollIntoView({
      behavior: isFirstLoad.current ? 'instant' : 'smooth',
    })
    isFirstLoad.current = false
  }, [messages])

  async function loadChat() {
    setPageLoading(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }

      setCurrentUserId(user.id)

      const conv = await loadMessages(params.id as string)
      if (!conv) {
        router.push('/messages')
        return
      }
      setConversation(conv)

      // Mark messages as read and update header badge
      await fetch(`/api/conversations/${params.id}/read`, { method: 'POST' })
      refreshMessages()
    } catch (error) {
      console.error('Error loading chat:', error)
    } finally {
      setPageLoading(false)
    }
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    setNewMessage(e.target.value)
    sendTypingIndicator()
  }

  function handleEdit(msg: ChatMessage) {
    setEditingMessage(msg)
    setNewMessage(msg.content || '')
    setReplyTo(null)
  }

  function cancelEdit() {
    setEditingMessage(null)
    setNewMessage('')
  }

  async function handleDelete(msg: ChatMessage) {
    if (!confirm(t('messages.confirmDelete'))) {
      return
    }
    await deleteMessage(msg.id)
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault()
    if (!conversation || !currentUserId) return

    const content = newMessage.trim()

    // Handle editing
    if (editingMessage) {
      if (!content) return // Editing requires text
      setNewMessage('')
      setEditingMessage(null)
      await editMessage(editingMessage.id, content)
      return
    }

    // Handle sending new message - require either content or images
    if (!content && pendingImages.length === 0) return

    const images = pendingImages.length > 0 ? [...pendingImages] : undefined
    const replyToId = replyTo?.id

    setNewMessage('')
    setPendingImages([])
    setShowImageUpload(false)
    setReplyTo(null)

    await sendMessage({
      conversationId: conversation.id,
      content,
      images,
      replyToId,
    })
  }

  if (pageLoading) {
    return <ChatLoadingSkeleton />
  }

  if (!conversation) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 bg-white">
        <div className="w-20 h-20 mb-6 rounded-2xl bg-[#f3f4f6] flex items-center justify-center">
          <MessageIcon className="text-gray-600" size={40} />
        </div>
        <h2 className="text-xl font-semibold text-gray-900 mb-2">{t('messages.notFound')}</h2>
        <p className="text-gray-500 mb-6 text-center max-w-md">
          {t('messages.notFoundDesc')}
        </p>
        <button
          onClick={() => router.push('/messages')}
          className="px-6 py-3 bg-[#6c8aff] text-white rounded-xl hover:bg-[#5b7eff] transition-all"
        >
          {t('messages.backToList')}
        </button>
      </div>
    )
  }

  return (
    <div className="fixed inset-x-0 top-[calc(4rem+env(safe-area-inset-top,0px))] bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] z-30 md:static md:h-[calc(100dvh-5rem)] flex flex-col bg-gradient-to-b from-[#eef2ff] to-[#e8edff] overflow-hidden">
      {/* Header */}
      <div className="flex-shrink-0 bg-white/80 backdrop-blur-xl border-b border-white/60 shadow-[0_1px_0_rgba(108,138,255,0.06)]">
        <div className="max-w-4xl mx-auto px-4 py-3.5">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/messages')}
              className="p-2 hover:bg-white/60 rounded-xl transition-colors"
              aria-label={t('common.back')}
            >
              <ChevronLeft size={20} className="text-gray-500" />
            </button>
            <Avatar
              src={conversation.other_user?.avatar_url}
              name={conversation.other_user?.full_name || 'User'}
              size="md"
            />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-gray-900 truncate">{conversation.other_user?.full_name}</p>
              {conversation.request && (
                <Link
                  href={`/requests/${conversation.request.id}`}
                  className="text-xs text-[#5b7eff] hover:text-[#6c8aff] flex items-center gap-1 truncate"
                >
                  <FileText size={12} className="shrink-0" />
                  <span className="truncate">{conversation.request.title}</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Messages - Scrollable Area */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <div className="max-w-4xl mx-auto">
          <ChatMessageList
            messages={messages}
            currentUserId={currentUserId}
            otherUserName={conversation.other_user?.full_name}
            isOtherTyping={isOtherTyping}
            onReply={setReplyTo}
            onEdit={handleEdit}
            onDelete={handleDelete}
          />
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Form */}
      <div className="flex-shrink-0 bg-white/80 backdrop-blur-xl border-t border-white/60 shadow-[0_-1px_0_rgba(108,138,255,0.06)] z-10">
        <form onSubmit={handleSend} className="max-w-4xl mx-auto px-4 py-3">
          {/* Edit Preview */}
          {editingMessage && (
            <div className="mb-2 flex items-center gap-2 p-2.5 bg-amber-500/10 rounded-2xl border border-amber-500/15">
              <div className="flex-1 min-w-0">
                <div className="text-xs text-amber-400 font-semibold mb-0.5">
                  {t('messages.editingMessage')}
                </div>
                <div className="text-sm text-[#111827] truncate">
                  {editingMessage.content?.slice(0, 60)}{editingMessage.content && editingMessage.content.length > 60 ? '...' : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={cancelEdit}
                className="p-1.5 text-gray-500 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                aria-label={t('common.close')}
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Reply Preview */}
          {replyTo && !editingMessage && (
            <div className="mb-2 flex items-center gap-2 p-2.5 bg-[#6c8aff]/5 rounded-2xl border border-[#6c8aff]/15">
              <div className="flex-1 min-w-0">
                <div className="text-xs text-[#5b7eff] font-semibold mb-0.5">
                  {t('messages.replyToMessage')}
                </div>
                <div className="text-sm text-[#111827] truncate">
                  {replyTo.content?.slice(0, 60)}{replyTo.content && replyTo.content.length > 60 ? '...' : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                className="p-1.5 text-gray-500 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                aria-label={t('common.close')}
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Image Upload Panel */}
          {showImageUpload && !editingMessage && (
            <div className="mb-3 p-3 bg-white/72 backdrop-blur-md rounded-2xl border border-white/60">
              <ImageUpload
                bucket="messages"
                userId={currentUserId || ''}
                multiple
                maxFiles={4}
                currentImages={pendingImages}
                onUpload={(urls) => setPendingImages([...pendingImages, ...urls])}
                onRemove={(url) => setPendingImages(pendingImages.filter(i => i !== url))}
                hint={t('messages.upToPhotos')}
              />
              <button
                type="button"
                onClick={() => {
                  setShowImageUpload(false)
                  setPendingImages([])
                }}
                className="text-sm text-gray-500 hover:text-gray-600 mt-2 font-medium"
              >
                {t('common.cancel')}
              </button>
            </div>
          )}

          {/* Pending Images Preview */}
          {pendingImages.length > 0 && !showImageUpload && (
            <div className="mb-3 flex gap-2 flex-wrap">
              {pendingImages.map((url, idx) => (
                <div key={idx} className="relative group" style={{ margin: '4px' }}>
                  <img src={url} alt="" className="w-16 h-16 object-cover rounded-lg border border-gray-200" />
                  <button
                    type="button"
                    onClick={() => setPendingImages(pendingImages.filter((_, i) => i !== idx))}
                    className="absolute -top-1.5 -right-1.5 bg-gray-800 hover:bg-gray-900 text-white rounded-full w-5 h-5 flex items-center justify-center transition-colors shadow-sm"
                    aria-label="Remove image"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Input Bar */}
          <div className="flex gap-2 items-end">
            {!editingMessage && (
              <button
                type="button"
                onClick={() => setShowImageUpload(!showImageUpload)}
                className={`p-2.5 rounded-xl transition-all ${
                  showImageUpload || pendingImages.length > 0
                    ? 'bg-gradient-to-br from-[#7b94ff] to-[#6c8aff] text-white shadow-[0_4px_12px_rgba(108,138,255,0.35)]'
                    : 'text-gray-400 hover:text-[#6c8aff] hover:bg-white/60'
                }`}
                title={t('messages.addPhoto')}
              >
                <ImageIcon size={20} />
              </button>
            )}
            <div className="flex-1 relative">
              <input
                type="text"
                value={newMessage}
                onChange={handleInputChange}
                placeholder={t('messages.placeholder')}
                className="w-full px-4 py-3 border border-white/65 bg-white/72 backdrop-blur-md rounded-xl text-[#111827] placeholder-[#9ca3af] focus:outline-none focus:border-[#6c8aff]/45 focus:ring-2 focus:ring-[#6c8aff]/12 focus:bg-white/88 transition-all"
              />
            </div>
            <Button
              type="submit"
              disabled={editingMessage ? !newMessage.trim() || sending : (!newMessage.trim() && pendingImages.length === 0) || sending}
              className="rounded-xl px-5 py-3 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_4px_16px_rgba(108,138,255,0.35)]"
            >
              {sending ? (
                <Loader2 size={20} className="animate-spin" />
              ) : (
                <Send size={20} />
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
