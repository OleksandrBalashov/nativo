'use client'

import { useState, useCallback } from 'react'
import type { ChatMessage } from './useChatRealtime'

interface SendMessageParams {
  conversationId: string
  content: string
  images?: string[]
  replyToId?: string
}

export function useChatMessages() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)

  const loadMessages = useCallback(async (conversationId: string) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/conversations/${conversationId}`)
      if (!res.ok) return null

      const payload = await res.json()
      setMessages(payload?.messages || [])
      return payload?.conversation || null
    } catch (error) {
      console.error('Error loading messages:', error)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  // Add message with deduplication
  const addMessage = useCallback((msg: ChatMessage) => {
    setMessages((prev) => {
      if (prev.some((m) => m.id === msg.id)) return prev
      return [...prev, msg]
    })
  }, [])

  const sendMessage = useCallback(async (params: SendMessageParams) => {
    setSending(true)
    try {
      const res = await fetch('/api/messages/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversation_id: params.conversationId,
          content: params.content,
          images: params.images?.length ? params.images : undefined,
          reply_to_id: params.replyToId || undefined,
        }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'Failed to send message')
      }

      const data = await res.json()
      // Optimistic update: immediately add the returned message to local state
      if (data.message) {
        addMessage(data.message)
      }

      return { success: true }
    } catch (error) {
      console.error('Error sending message:', error)
      return { success: false, error: error instanceof Error ? error.message : 'Failed to send' }
    } finally {
      setSending(false)
    }
  }, [addMessage])

  const editMessage = useCallback(async (messageId: string, newContent: string) => {
    setSending(true)
    try {
      const res = await fetch(`/api/messages/${messageId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: newContent }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'Failed to edit message')
      }

      const data = await res.json()
      // Update the message in local state
      if (data.message) {
        setMessages((prev) =>
          prev.map((m) => (m.id === messageId ? { ...m, content: newContent, edited_at: data.message.edited_at } : m))
        )
      }

      return { success: true }
    } catch (error) {
      console.error('Error editing message:', error)
      return { success: false, error: error instanceof Error ? error.message : 'Failed to edit' }
    } finally {
      setSending(false)
    }
  }, [])

  const deleteMessage = useCallback(async (messageId: string) => {
    setSending(true)
    try {
      const res = await fetch(`/api/messages/${messageId}`, {
        method: 'DELETE',
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'Failed to delete message')
      }

      // Remove the message from local state
      setMessages((prev) => prev.filter((m) => m.id !== messageId))

      return { success: true }
    } catch (error) {
      console.error('Error deleting message:', error)
      return { success: false, error: error instanceof Error ? error.message : 'Failed to delete' }
    } finally {
      setSending(false)
    }
  }, [])

  const clearMessages = useCallback(() => {
    setMessages([])
  }, [])

  return {
    messages,
    loading,
    sending,
    loadMessages,
    addMessage,
    sendMessage,
    editMessage,
    deleteMessage,
    clearMessages,
  }
}
