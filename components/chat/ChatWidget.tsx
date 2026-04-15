'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { X, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useChatOptional } from '@/components/providers/ChatProvider'
import { useChatRealtime } from '@/hooks/useChatRealtime'
import { useChatMessages } from '@/hooks/useChatMessages'
import { ChatMessageList } from './ChatMessageList'
import { ChatInputForm } from './ChatInputForm'
import { Avatar } from '@/components/ui/avatar'
import { useTranslation } from '@/lib/i18n'
import { initSoundOnInteraction } from '@/lib/sounds'
import type { ChatMessage } from '@/hooks/useChatRealtime'

interface ConversationInfo {
  id: string
  participant_1: string
  participant_2: string
  request?: { id: string; title: string }
  other_user?: { id: string; full_name: string; avatar_url?: string }
}

export function ChatWidget() {
  const chat = useChatOptional()
  const { t } = useTranslation()
  const supabase = createClient()
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [conversation, setConversation] = useState<ConversationInfo | null>(null)
  const [isOtherTyping, setIsOtherTyping] = useState(false)
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null)
  const [isMobile, setIsMobile] = useState(false)
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const {
    messages,
    loading,
    sending,
    loadMessages,
    addMessage,
    sendMessage,
    clearMessages,
  } = useChatMessages()

  // Detect mobile
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  // Get current user
  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) setCurrentUserId(user.id)
    })
    initSoundOnInteraction()
  }, [])

  // Load conversation when activeConversationId changes
  useEffect(() => {
    if (!chat?.activeConversationId || !chat.isWidgetOpen) {
      setConversation(null)
      clearMessages()
      return
    }

    async function load() {
      const conv = await loadMessages(chat!.activeConversationId!)
      setConversation(conv)

      // Mark as read
      if (chat!.activeConversationId) {
        fetch(`/api/conversations/${chat!.activeConversationId}/read`, { method: 'POST' }).catch(() => {})
      }
    }

    load()
  }, [chat?.activeConversationId, chat?.isWidgetOpen])

  // Handle typing indicator timeout
  const handleTyping = useCallback((userId: string) => {
    setIsOtherTyping(true)
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    typingTimeoutRef.current = setTimeout(() => setIsOtherTyping(false), 3000)
  }, [])

  // Realtime subscription
  const { sendTypingIndicator } = useChatRealtime({
    conversationId: (chat?.isWidgetOpen && !chat?.isOnMessagesPage) ? chat?.activeConversationId ?? null : null,
    currentUserId,
    onNewMessage: (msg) => {
      addMessage(msg)
      setIsOtherTyping(false)
      // Mark as read if widget is open
      if (chat?.activeConversationId) {
        fetch(`/api/conversations/${chat.activeConversationId}/read`, { method: 'POST' }).catch(() => {})
      }
    },
    onTyping: handleTyping,
  })

  // Handle send
  const handleSend = useCallback(
    async (content: string, images?: string[], replyToId?: string) => {
      if (!chat?.activeConversationId) return
      await sendMessage({
        conversationId: chat.activeConversationId,
        content,
        images,
        replyToId,
      })
    },
    [chat?.activeConversationId, sendMessage]
  )

  // Don't render if no context, or widget is closed, or on messages page
  if (!chat || !chat.isWidgetOpen || chat.isOnMessagesPage) return null

  const panelClasses = isMobile
    ? 'fixed inset-0 z-50 flex flex-col bg-white'
    : 'fixed bottom-4 right-4 z-[45] w-96 h-[600px] flex flex-col bg-white/88 backdrop-blur-2xl border border-white/65 rounded-2xl shadow-[0_16px_56px_rgba(108,138,255,0.18),0_8px_24px_rgba(0,0,0,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] overflow-hidden'

  return (
    <div
      className={panelClasses}
      style={isMobile
        ? { height: '100dvh', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }
        : { maxHeight: 'calc(100vh - 2rem)' }
      }
    >
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center gap-3 shrink-0" style={isMobile ? { paddingTop: 'max(0.75rem, env(safe-area-inset-top, 0.75rem))' } : undefined}>
        <button onClick={chat.closeChat} className="p-1 hover:bg-[#f3f4f6] rounded-xl transition-colors" aria-label="Close chat">
          <X size={20} className="text-gray-500" />
        </button>
        {conversation?.other_user && (
          <>
            <Avatar
              src={conversation.other_user.avatar_url}
              name={conversation.other_user.full_name || 'User'}
              size="sm"
            />
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm text-gray-900 truncate">{conversation.other_user.full_name}</p>
              {conversation.request && (
                <p className="text-xs text-[#5b7eff] truncate">{conversation.request.title}</p>
              )}
            </div>
          </>
        )}
      </div>

      {/* Messages */}
      {loading ? (
        <div className="flex-1 flex items-center justify-center bg-white">
          <Loader2 size={24} className="animate-spin text-[#6c8aff]" />
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto bg-white">
          <ChatMessageList
            messages={messages}
            currentUserId={currentUserId}
            otherUserName={conversation?.other_user?.full_name}
            isOtherTyping={isOtherTyping}
            onReply={setReplyTo}
          />
        </div>
      )}

      {/* Input */}
      <div className="shrink-0">
        <ChatInputForm
          onSend={handleSend}
          onTyping={sendTypingIndicator}
          sending={sending}
          replyTo={replyTo}
          onCancelReply={() => setReplyTo(null)}
        />
      </div>
    </div>
  )
}
