'use client'

import { useState } from 'react'
import { Reply, Pencil, Trash2, MoreHorizontal } from 'lucide-react'
import type { ChatMessage } from '@/hooks/useChatRealtime'
import { useTranslation } from '@/lib/i18n'
import { MessageTranslation } from './MessageTranslation'

interface ChatMessageListProps {
  messages: ChatMessage[]
  currentUserId: string | null
  otherUserName?: string
  isOtherTyping: boolean
  onReply?: (msg: ChatMessage) => void
  onEdit?: (msg: ChatMessage) => void
  onDelete?: (msg: ChatMessage) => void
}

function ChatImage({ url, idx }: { url: string; idx: number }) {
  const [error, setError] = useState(false)
  if (error) {
    return (
      <div className="w-full h-36 rounded-xl bg-white/20 flex items-center justify-center">
        <span className="text-white/50 text-xs">Image unavailable</span>
      </div>
    )
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="block">
      <img
        src={url}
        alt={`Image ${idx + 1}`}
        onError={() => setError(true)}
        className="rounded-xl w-full object-cover"
        style={{ maxHeight: '200px' }}
      />
    </a>
  )
}

export function ChatMessageList({
  messages,
  currentUserId,
  otherUserName,
  isOtherTyping,
  onReply,
  onEdit,
  onDelete,
}: ChatMessageListProps) {
  const { t } = useTranslation()
  const [activeMenu, setActiveMenu] = useState<string | null>(null)

  return (
    <div className="px-4 py-6 space-y-1" role="log" aria-live="polite">
      {messages.map((msg, idx) => {
        const isOwn = msg.sender_id === currentUserId
        const replyMessage = msg.reply_to_id
          ? messages.find((m) => m.id === msg.reply_to_id)
          : null

        // Group consecutive messages from same sender
        const prevMsg = messages[idx - 1]
        const nextMsg = messages[idx + 1]
        const isFirst = !prevMsg || prevMsg.sender_id !== msg.sender_id
        const isLast = !nextMsg || nextMsg.sender_id !== msg.sender_id

        const isMenuOpen = activeMenu === msg.id

        return (
          <div
            key={msg.id}
            className={`flex ${isOwn ? 'justify-end' : 'justify-start'} group ${isFirst ? 'mt-3' : 'mt-0.5'}`}
          >
            <div className={`flex items-end gap-2 max-w-[75%] ${isOwn ? 'flex-row-reverse' : ''}`}>

              {/* Bubble */}
              <div className="relative">
                <div
                  className={[
                    'px-4 py-2.5 relative',
                    // Shape — iPhone-style tail only on first message of group
                    isOwn
                      ? isFirst
                        ? 'rounded-[20px] rounded-tr-[6px]'
                        : 'rounded-[20px]'
                      : isFirst
                        ? 'rounded-[20px] rounded-tl-[6px]'
                        : 'rounded-[20px]',
                    // Colors
                    isOwn
                      ? 'bg-gradient-to-br from-[#7b94ff] to-[#5f7ef5] text-white border border-white/20 shadow-[0_4px_20px_rgba(108,138,255,0.45),inset_0_1px_0_rgba(255,255,255,0.22)]'
                      : 'bg-white/88 backdrop-blur-md border border-white/70 text-gray-900 shadow-[0_2px_12px_rgba(0,0,0,0.07),inset_0_1px_0_rgba(255,255,255,0.9)]',
                  ].join(' ')}
                >
                  {/* Reply reference */}
                  {replyMessage && (
                    <div
                      className={`text-xs mb-2.5 pb-2 border-b flex items-start gap-1.5 ${
                        isOwn ? 'border-white/20' : 'border-gray-200'
                      }`}
                    >
                      <div className={`w-0.5 self-stretch rounded-full flex-shrink-0 ${isOwn ? 'bg-white/40' : 'bg-[#6c8aff]/50'}`} />
                      <div>
                        <div className={`font-semibold mb-0.5 ${isOwn ? 'text-white/60' : 'text-[#6c8aff]'}`}>
                          {replyMessage.sender_id === currentUserId ? t('messages.you') : otherUserName}
                        </div>
                        <div className={`truncate max-w-[200px] ${isOwn ? 'text-white/50' : 'text-gray-500'}`}>
                          {replyMessage.content?.slice(0, 60)}
                          {replyMessage.content && replyMessage.content.length > 60 ? '…' : ''}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Images */}
                  {msg.images && msg.images.length > 0 && (
                    <div className={`grid gap-1.5 mb-2 ${msg.images.length > 1 ? 'grid-cols-2' : 'grid-cols-1'} max-w-[220px]`}>
                      {msg.images.map((url, idx) => (
                        <ChatImage key={idx} url={url} idx={idx} />
                      ))}
                    </div>
                  )}

                  {/* Text content */}
                  {msg.content && (
                    <p className="whitespace-pre-wrap break-words leading-relaxed text-[0.9375rem]">
                      {msg.content}
                    </p>
                  )}

                  {/* Translation */}
                  {msg.content && (
                    <MessageTranslation
                      messageId={msg.id}
                      content={msg.content}
                      isOwn={isOwn}
                    />
                  )}

                  {/* Footer: time + status */}
                  {isLast && (
                    <div className={`flex items-center gap-1 mt-1 ${isOwn ? 'justify-end' : 'justify-start'}`}>
                      <span className={`text-[0.6875rem] leading-none ${isOwn ? 'text-white/50' : 'text-gray-400'}`}>
                        {new Date(msg.created_at).toLocaleTimeString('uk-UA', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {msg.edited_at && <span className="ml-1 italic">({t('messages.edited')})</span>}
                      </span>
                      {isOwn && (
                        <span className={`text-[0.6875rem] ${msg.is_read ? 'text-white/70' : 'text-white/40'}`} aria-label={msg.is_read ? 'Read' : 'Sent'}>
                          {msg.is_read ? '✓✓' : '✓'}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Action menu — desktop hover, mobile ⋯ button */}
                <div
                  className={[
                    'absolute top-1/2 -translate-y-1/2 flex items-center gap-0.5',
                    'transition-all duration-200',
                    isOwn ? 'right-full mr-1.5' : 'left-full ml-1.5',
                    // Desktop: show on hover
                    'md:opacity-0 md:group-hover:opacity-100',
                    // Mobile: show when menu open
                    isMenuOpen ? 'opacity-100' : 'opacity-0',
                  ].join(' ')}
                >
                  {isOwn && onDelete && (
                    <button
                      onClick={() => { onDelete(msg); setActiveMenu(null) }}
                      className="p-1.5 rounded-xl bg-white/80 backdrop-blur-md border border-white/60 shadow-sm hover:bg-red-50 hover:border-red-200 transition-all"
                      title={t('messages.deleteMessage')}
                    >
                      <Trash2 size={14} className="text-red-400" />
                    </button>
                  )}
                  {isOwn && onEdit && (
                    <button
                      onClick={() => { onEdit(msg); setActiveMenu(null) }}
                      className="p-1.5 rounded-xl bg-white/80 backdrop-blur-md border border-white/60 shadow-sm hover:bg-white transition-all"
                      title={t('messages.editMessage')}
                    >
                      <Pencil size={14} className="text-gray-500" />
                    </button>
                  )}
                  {onReply && (
                    <button
                      onClick={() => { onReply(msg); setActiveMenu(null) }}
                      className="p-1.5 rounded-xl bg-white/80 backdrop-blur-md border border-white/60 shadow-sm hover:bg-white transition-all"
                      title={t('messages.replyToMessage')}
                    >
                      <Reply size={14} className="text-gray-500" />
                    </button>
                  )}
                </div>

                {/* Mobile ⋯ trigger — only visible on mobile, shows on tap */}
                <button
                  onClick={() => setActiveMenu(isMenuOpen ? null : msg.id)}
                  className={[
                    'md:hidden absolute top-1/2 -translate-y-1/2 p-1 rounded-lg transition-all',
                    isOwn ? 'right-full mr-0.5' : 'left-full ml-0.5',
                    'opacity-0 group-focus-within:opacity-100 group-active:opacity-100',
                    isMenuOpen ? 'opacity-100' : '',
                  ].join(' ')}
                  aria-label="Message actions"
                >
                  <MoreHorizontal size={16} className="text-gray-400" />
                </button>
              </div>
            </div>
          </div>
        )
      })}

      {/* Typing indicator */}
      {isOtherTyping && (
        <div className="flex justify-start mt-3">
          <div className="bg-white/88 backdrop-blur-md border border-white/70 shadow-[0_2px_12px_rgba(0,0,0,0.07)] rounded-[20px] rounded-tl-[6px] px-4 py-3 flex items-center gap-1.5">
            {[0, 150, 300].map((delay) => (
              <span
                key={delay}
                className="w-1.5 h-1.5 bg-[#6c8aff]/60 rounded-full animate-bounce"
                style={{ animationDelay: `${delay}ms` }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
