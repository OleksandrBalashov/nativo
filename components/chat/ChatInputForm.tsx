'use client'

import { useState, useRef } from 'react'
import { X, ImageIcon, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslation } from '@/lib/i18n'
import { compressImage, uploadImage, validateImage } from '@/lib/storage'
import { createClient } from '@/lib/supabase/client'
import type { ChatMessage } from '@/hooks/useChatRealtime'

interface ChatInputFormProps {
  onSend: (content: string, images?: string[], replyToId?: string) => Promise<void>
  onTyping: () => void
  sending: boolean
  replyTo: ChatMessage | null
  onCancelReply: () => void
  className?: string
}

export function ChatInputForm({
  onSend,
  onTyping,
  sending,
  replyTo,
  onCancelReply,
  className,
}: ChatInputFormProps) {
  const { t } = useTranslation()
  const [newMessage, setNewMessage] = useState('')
  const [pendingImages, setPendingImages] = useState<{ file: File; preview: string }[]>([])
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    setNewMessage(e.target.value)
    onTyping()
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (!files || files.length === 0) return

    const newImages: { file: File; preview: string }[] = []
    for (let i = 0; i < Math.min(files.length, 3 - pendingImages.length); i++) {
      const file = files[i]
      const validation = validateImage(file)
      if (!validation.valid) {
        alert(validation.error)
        continue
      }
      newImages.push({
        file,
        preview: URL.createObjectURL(file),
      })
    }

    setPendingImages((prev) => [...prev, ...newImages].slice(0, 3))
    // Reset input so re-selecting the same file works
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function removeImage(index: number) {
    setPendingImages((prev) => {
      URL.revokeObjectURL(prev[index].preview)
      return prev.filter((_, i) => i !== index)
    })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if ((!newMessage.trim() && pendingImages.length === 0) || sending || uploading) return

    const content = newMessage.trim()
    setNewMessage('')
    onCancelReply()

    let imageUrls: string[] | undefined

    if (pendingImages.length > 0) {
      setUploading(true)
      try {
        const supabase = createClient()
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return

        const urls: string[] = []
        for (const img of pendingImages) {
          const compressed = await compressImage(img.file)
          const result = await uploadImage(compressed, 'messages', user.id)
          if (result.url) urls.push(result.url)
          URL.revokeObjectURL(img.preview)
        }
        if (urls.length > 0) imageUrls = urls
      } catch (err) {
        console.error('Image upload error:', err)
      } finally {
        setUploading(false)
        setPendingImages([])
      }
    }

    await onSend(content || '\u{1F4F7}', imageUrls, replyTo?.id)
  }

  const isBusy = sending || uploading

  return (
    <form onSubmit={handleSubmit} className={`bg-[#f3f4f6] border-t border-gray-200 p-3 ${className || ''}`}>
      {/* Reply Preview */}
      {replyTo && (
        <div className="mb-2 flex items-center gap-2 p-2 bg-[#6c8aff]/10 rounded-xl border-l-4 border-[#6c8aff]">
          <div className="flex-1 min-w-0">
            <div className="text-xs text-[#5b7eff] font-medium mb-0.5">
              {t('messages.replyToMessage')}
            </div>
            <div className="text-sm text-gray-500 truncate">
              {replyTo.content?.slice(0, 60)}
              {replyTo.content && replyTo.content.length > 60 ? '...' : ''}
            </div>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            className="p-1 text-gray-500 hover:text-gray-500 transition-colors"
            aria-label="Cancel reply"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Image Previews */}
      {pendingImages.length > 0 && (
        <div className="mb-2 flex gap-2 flex-wrap">
          {pendingImages.map((img, i) => (
            <div key={i} className="relative w-16 h-16 rounded-xl overflow-hidden border border-gray-200">
              <img src={img.preview} alt="" className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => removeImage(i)}
                className="absolute top-0 right-0 bg-black/60 text-white rounded-bl-xl p-0.5"
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2 items-center">
        {/* Image upload button */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          onChange={handleFileSelect}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isBusy || pendingImages.length >= 3}
          className="p-2 text-gray-500 hover:text-[#5b7eff] disabled:opacity-40 transition-colors"
          title={t('messages.attachImage') || 'Attach image'}
          aria-label="Attach image"
        >
          <ImageIcon size={20} />
        </button>

        <input
          type="text"
          value={newMessage}
          onChange={handleInputChange}
          placeholder={t('messages.placeholder')}
          className="flex-1 px-4 py-2 bg-white border border-[rgba(255,255,255,0.06)] rounded-xl text-gray-900 placeholder-[#6b7280] focus:outline-none focus:ring-2 focus:ring-[#6c8aff]/50 focus:border-[#6c8aff] text-sm transition-colors"
        />
        <Button
          type="submit"
          disabled={(!newMessage.trim() && pendingImages.length === 0) || isBusy}
          className="bg-[#6c8aff] hover:bg-[#5b7eff] text-white rounded-xl px-4 h-9 text-sm font-medium transition-colors disabled:opacity-40"
          aria-label="Send message"
        >
          {uploading ? (
            <Loader2 size={16} className="animate-spin" />
          ) : sending ? '...' : t('messages.send')}
        </Button>
      </div>
    </form>
  )
}
