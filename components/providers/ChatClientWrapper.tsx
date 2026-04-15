'use client'

import { ChatProvider } from './ChatProvider'
import { ChatWidget } from '@/components/chat/ChatWidget'

export function ChatClientWrapper({ children }: { children: React.ReactNode }) {
  return (
    <ChatProvider>
      {children}
      <ChatWidget />
    </ChatProvider>
  )
}
