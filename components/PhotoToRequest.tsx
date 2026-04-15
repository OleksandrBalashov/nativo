'use client'

import { useState, useRef } from 'react'
import { useTranslation } from '@/lib/i18n'
import { Camera, Loader2, Sparkles, X } from 'lucide-react'

interface PhotoSuggestion {
  title: string
  description: string
  category_id: number | null
  is_urgent: boolean
  estimated_price_from: number | null
  estimated_price_to: number | null
  detected_issue: string
}

interface Props {
  onSuggestion: (suggestion: PhotoSuggestion, imageUrl: string) => void
}

/** Resize image on canvas and return a base64 data URL (JPEG, max 1024px) */
function resizeImage(file: File, maxSize = 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      let { width, height } = img
      if (width > maxSize || height > maxSize) {
        const scale = maxSize / Math.max(width, height)
        width = Math.round(width * scale)
        height = Math.round(height * scale)
      }
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) return reject(new Error('Canvas not supported'))
      ctx.drawImage(img, 0, 0, width, height)
      resolve(canvas.toDataURL('image/jpeg', 0.8))
    }
    img.onerror = () => reject(new Error('Failed to load image'))
    img.src = URL.createObjectURL(file)
  })
}

export function PhotoToRequest({ onSuggestion }: Props) {
  const { t, language } = useTranslation()
  const [analyzing, setAnalyzing] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  async function handlePhoto(file: File) {
    if (!file || !file.type.startsWith('image/')) return

    setError('')
    setAnalyzing(true)

    try {
      // Resize & convert to base64 data URL
      const dataUrl = await resizeImage(file)
      setPreview(dataUrl)

      // Send base64 directly to API (OpenAI Vision accepts data URLs)
      const res = await fetch('/api/ai/photo-to-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_url: dataUrl, language }),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Analysis failed')
      }

      const data = await res.json()
      if (data.suggestion) {
        onSuggestion(data.suggestion, dataUrl)
      }
    } catch (err: any) {
      console.error('Photo analysis error:', err)
      setError(err.message || 'Failed to analyze photo')
    } finally {
      setAnalyzing(false)
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file) handlePhoto(file)
  }

  function reset() {
    setPreview(null)
    setError('')
    setAnalyzing(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  return (
    <div className="mb-6">
      <input
        type="file"
        accept="image/*"
        capture="environment"
        ref={fileInputRef}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) handlePhoto(file)
        }}
      />

      {!preview && !analyzing && (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          className="w-full border-2 border-dashed border-[#6c8aff]/30 rounded-2xl p-6 text-center hover:border-[#6c8aff]/60 hover:bg-[#6c8aff]/5 transition-all duration-300 group"
        >
          <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[#6c8aff]/10 flex items-center justify-center group-hover:bg-[#6c8aff]/20 transition-colors">
            <Camera size={24} className="text-[#6c8aff]" />
          </div>
          <p className="text-sm font-medium text-gray-700">
            {t('photoRequest.title')}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            {t('photoRequest.hint')}
          </p>
        </button>
      )}

      {analyzing && (
        <div className="w-full border border-[#6c8aff]/20 rounded-2xl p-6 text-center bg-[#6c8aff]/5">
          {preview && (
            <img src={preview} alt="" className="w-24 h-24 object-cover rounded-xl mx-auto mb-3 opacity-60" />
          )}
          <div className="flex items-center justify-center gap-2 mb-2">
            <Loader2 size={18} className="animate-spin text-[#6c8aff]" />
            <Sparkles size={16} className="text-amber-500" />
          </div>
          <p className="text-sm font-medium text-gray-700">
            {t('photoRequest.analyzing')}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            {t('photoRequest.wait')}
          </p>
        </div>
      )}

      {error && (
        <div className="mt-3 flex items-center gap-2 text-xs text-red-500 bg-red-50 rounded-xl px-3 py-2">
          <X size={14} />
          {error}
          <button onClick={reset} className="ml-auto text-red-400 hover:text-red-600 text-xs underline">
            {t('common.retry')}
          </button>
        </div>
      )}
    </div>
  )
}
