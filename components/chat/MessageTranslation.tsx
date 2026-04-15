'use client'

import { useState } from 'react'
import { Languages } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

interface MessageTranslationProps {
  messageId: string
  content: string
  isOwn: boolean
}

export function MessageTranslation({ messageId, content, isOwn }: MessageTranslationProps) {
  const { t, language } = useTranslation()
  const [translated, setTranslated] = useState<string | null>(null)
  const [sourceLanguage, setSourceLanguage] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [showOriginal, setShowOriginal] = useState(false)

  const handleTranslate = async () => {
    if (translated && !showOriginal) {
      setShowOriginal(true)
      return
    }
    if (showOriginal) {
      setShowOriginal(false)
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/ai/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: content,
          target_language: language,
          message_id: messageId,
        }),
      })

      if (!res.ok) throw new Error('Translation failed')

      const data = await res.json()
      setTranslated(data.translated)
      setSourceLanguage(data.source_language)
    } catch {
      setTranslated(null)
    } finally {
      setLoading(false)
    }
  }

  const langNames: Record<string, string> = {
    uk: 'UK', ru: 'RU', de: 'DE', en: 'EN', tr: 'TR', pl: 'PL', ar: 'AR', ro: 'RO',
  }

  return (
    <div className="mt-1.5">
      {/* Translated text block — shown above the button */}
      {translated && !showOriginal && (
        <div className={`mb-1.5 pt-1.5 border-t text-sm leading-relaxed ${
          isOwn ? 'border-white/15 text-white/75' : 'border-gray-100 text-gray-600'
        }`}>
          <p className="whitespace-pre-wrap break-words">{translated}</p>
          {sourceLanguage && (
            <span className={`text-[0.6875rem] ${isOwn ? 'text-white/40' : 'text-gray-400'}`}>
              {t('messages.translatedFrom', { lang: langNames[sourceLanguage] || sourceLanguage })}
            </span>
          )}
        </div>
      )}

      {/* Translate toggle button */}
      <button
        onClick={handleTranslate}
        disabled={loading}
        className={`inline-flex items-center gap-1 text-[0.6875rem] font-medium transition-colors ${
          isOwn
            ? 'text-white/40 hover:text-white/70'
            : 'text-gray-400 hover:text-[#6c8aff]'
        } ${loading ? 'opacity-50 cursor-wait' : ''}`}
      >
        <Languages size={11} />
        {loading
          ? t('messages.translating')
          : translated && !showOriginal
            ? t('messages.showOriginal')
            : t('messages.translate')}
      </button>
    </div>
  )
}
