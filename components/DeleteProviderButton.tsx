'use client'

import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { Trash2, AlertTriangle } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

function ConfirmModal({
  onConfirm,
  onCancel,
  loading,
  error,
  t,
}: {
  onConfirm: () => void
  onCancel: () => void
  loading: boolean
  error: string | null
  t: (k: string) => string
}) {
  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
        onClick={() => !loading && onCancel()}
      />

      {/* Dialog */}
      <div className="relative w-full max-w-sm bg-white rounded-2xl shadow-[0_32px_80px_rgba(0,0,0,0.22),0_4px_16px_rgba(0,0,0,0.10)] border border-gray-200 p-6 animate-scale-in">
        {/* Icon + title */}
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-full bg-red-50 border border-red-100 flex items-center justify-center shrink-0">
            <AlertTriangle size={19} className="text-red-500" />
          </div>
          <h2 className="text-[0.9375rem] font-semibold text-gray-900 leading-tight">
            {t('providers.profile.deleteProfile')}
          </h2>
        </div>

        <p className="text-sm text-gray-500 leading-relaxed mb-5">
          {t('providers.profile.deleteProfileConfirm')}
        </p>

        {error && (
          <p className="text-sm text-red-500 mb-4 bg-red-50 rounded-xl px-3 py-2">{error}</p>
        )}

        <div className="flex gap-2">
          <button
            onClick={onCancel}
            disabled={loading}
            className="flex-1 px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors disabled:opacity-50"
          >
            {t('common.cancel')}
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-red-500 hover:bg-red-600 rounded-xl transition-colors disabled:opacity-60 flex items-center justify-center gap-1.5"
          >
            {loading ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                {t('providers.profile.deleting')}
              </>
            ) : (
              t('providers.profile.deleteProfileConfirmButton')
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}

export function DeleteProviderButton() {
  const { t } = useTranslation()
  const router = useRouter()
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => { setMounted(true) }, [])

  const handleDelete = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/providers/me', { method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed')
      }
      router.push('/')
      router.refresh()
    } catch (e: any) {
      setError(e.message)
      setLoading(false)
    }
  }

  return (
    <>
      <button
        onClick={() => setShowConfirm(true)}
        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-red-500 hover:text-red-600 hover:bg-red-50 rounded-xl border border-red-200/70 hover:border-red-300 transition-all duration-200"
      >
        <Trash2 size={14} />
        {t('providers.profile.deleteProfile')}
      </button>

      {mounted && showConfirm && (
        <ConfirmModal
          onConfirm={handleDelete}
          onCancel={() => setShowConfirm(false)}
          loading={loading}
          error={error}
          t={t}
        />
      )}
    </>
  )
}
