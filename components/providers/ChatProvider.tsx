'use client'

import { createContext, useContext, useState, useCallback } from 'react'
import { usePathname } from 'next/navigation'

interface ChatContextType {
  isWidgetOpen: boolean
  activeConversationId: string | null
  openChat: (conversationId: string) => void
  openNewChat: (otherUserId: string) => Promise<void>
  closeChat: () => void
  isOnMessagesPage: boolean
}

const ChatContext = createContext<ChatContextType | null>(null)

export function useChat() {
  const ctx = useContext(ChatContext)
  if (!ctx) {
    throw new Error('useChat must be used within ChatProvider')
  }
  return ctx
}

// Safe version that returns null outside provider
export function useChatOptional() {
  return useContext(ChatContext)
}

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [isWidgetOpen, setIsWidgetOpen] = useState(false)
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)

  // Don't show widget when on /messages/[id] page
  const isOnMessagesPage = /^\/messages\/[^/]+$/.test(pathname || '')

  const openChat = useCallback((conversationId: string) => {
    setActiveConversationId(conversationId)
    setIsWidgetOpen(true)
  }, [])

  const openNewChat = useCallback(async (otherUserId: string) => {
    const res = await fetch('/api/conversations/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ otherUserId }),
    })

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}))
      throw new Error(errData.error || 'Failed to start conversation')
    }

    const data = await res.json()
    if (!data.conversationId) {
      throw new Error('No conversation ID returned')
    }

    setActiveConversationId(data.conversationId)
    setIsWidgetOpen(true)
  }, [])

  const closeChat = useCallback(() => {
    setIsWidgetOpen(false)
    setActiveConversationId(null)
  }, [])

  return (
    <ChatContext.Provider
      value={{
        isWidgetOpen,
        activeConversationId,
        openChat,
        openNewChat,
        closeChat,
        isOnMessagesPage,
      }}
    >
      {children}
    </ChatContext.Provider>
  )
}
