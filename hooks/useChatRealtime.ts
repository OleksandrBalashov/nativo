'use client'

import { useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { playMessageSound } from '@/lib/sounds'

export interface ChatMessage {
  id: string
  content: string
  images?: string[]
  sender_id: string
  is_read: boolean
  created_at: string
  edited_at?: string
  reply_to_id?: string
  conversation_id: string
}

interface UseChatRealtimeOptions {
  conversationId: string | null
  currentUserId: string | null
  onNewMessage: (msg: ChatMessage) => void
  onUpdateMessage?: (msg: ChatMessage) => void
  onDeleteMessage?: (id: string) => void
  onTyping: (userId: string) => void
}

export function useChatRealtime({
  conversationId,
  currentUserId,
  onNewMessage,
  onUpdateMessage,
  onDeleteMessage,
  onTyping,
}: UseChatRealtimeOptions) {
  const supabase = createClient()
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastTypingSentRef = useRef<number>(0)
  const onNewMessageRef = useRef(onNewMessage)
  const onUpdateMessageRef = useRef(onUpdateMessage)
  const onDeleteMessageRef = useRef(onDeleteMessage)
  const onTypingRef = useRef(onTyping)

  // Keep callback refs up to date
  onNewMessageRef.current = onNewMessage
  onUpdateMessageRef.current = onUpdateMessage
  onDeleteMessageRef.current = onDeleteMessage
  onTypingRef.current = onTyping

  useEffect(() => {
    if (!conversationId || !currentUserId) return

    const channel = supabase
      .channel(`chat:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const newMsg = payload.new as ChatMessage
          onNewMessageRef.current(newMsg)
          if (newMsg.sender_id !== currentUserId) {
            playMessageSound()
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const updated = payload.new as ChatMessage
          onUpdateMessageRef.current?.(updated)
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const deleted = payload.old as { id: string }
          onDeleteMessageRef.current?.(deleted.id)
        }
      )
      .on(
        'broadcast',
        { event: 'typing' },
        (payload) => {
          if (payload.payload?.user_id !== currentUserId) {
            onTypingRef.current(payload.payload?.user_id)
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current)
      }
    }
  }, [conversationId, currentUserId])

  // Send typing indicator (throttled)
  function sendTypingIndicator() {
    if (!conversationId || !currentUserId) return

    const now = Date.now()
    if (now - lastTypingSentRef.current < 2000) return
    lastTypingSentRef.current = now

    const channel = supabase.channel(`chat:${conversationId}`)
    channel.send({
      type: 'broadcast',
      event: 'typing',
      payload: { user_id: currentUserId },
    })
  }

  return { sendTypingIndicator }
}
