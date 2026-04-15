'use client'

import { useState } from 'react'
import { Sparkles, CheckCircle, AlertTriangle, Info } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

interface Suggestion {
  type: string
  priority: 'high' | 'medium' | 'low'
  text: string
}

interface ProviderProfileSuggestionsProps {
  onApplyDescription: (text: string) => void
}

export function ProviderProfileSuggestions({ onApplyDescription }: ProviderProfileSuggestionsProps) {
  const { t, language } = useTranslation()
  const [loading, setLoading] = useState(false)
  const [score, setScore] = useState<number | null>(null)
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [generatedDescription, setGeneratedDescription] = useState('')

  const handleAnalyze = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/ai/provider-suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language }),
      })

      if (!res.ok) throw new Error('Failed')

      const data = await res.json()
      setScore(data.score)
      setSuggestions(data.suggestions || [])
      setGeneratedDescription(data.generated_description || '')
    } catch {
      setSuggestions([])
    } finally {
      setLoading(false)
    }
  }

  const priorityIcon = (p: string) => {
    if (p === 'high') return <AlertTriangle size={14} className="text-amber-500" />
    if (p === 'medium') return <Info size={14} className="text-[#6c8aff]" />
    return <CheckCircle size={14} className="text-green-500" />
  }

  return (
    <div className="bg-gradient-to-br from-[#6c8aff]/5 to-transparent border border-[#6c8aff]/15 rounded-2xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Sparkles size={18} className="text-[#6c8aff]" />
          <span className="font-semibold text-[#111827]">{t('providerAI.title')}</span>
        </div>
        <button
          onClick={handleAnalyze}
          disabled={loading}
          className="px-4 py-1.5 text-sm bg-[#6c8aff] text-white rounded-xl hover:bg-[#5b7eff] transition-colors disabled:opacity-50"
        >
          {loading ? t('providerAI.analyzing') : t('providerAI.analyze')}
        </button>
      </div>

      {score !== null && (
        <>
          {/* Score */}
          <div className="flex items-center gap-3 mb-4">
            <div className="relative w-12 h-12">
              <svg className="w-12 h-12 -rotate-90" viewBox="0 0 36 36">
                <path
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="#e5e7eb"
                  strokeWidth="3"
                />
                <path
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke={score >= 70 ? '#22c55e' : score >= 40 ? '#f59e0b' : '#ef4444'}
                  strokeWidth="3"
                  strokeDasharray={`${score}, 100`}
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-[#111827]">
                {score}
              </span>
            </div>
            <span className="text-sm text-gray-500">{t('providerAI.profileScore')}</span>
          </div>

          {/* Suggestions */}
          {suggestions.length > 0 && (
            <div className="space-y-2 mb-4">
              {suggestions.map((s, i) => (
                <div key={i} className="flex gap-2 text-sm bg-white rounded-xl p-3 border border-gray-100">
                  {priorityIcon(s.priority)}
                  <span className="text-gray-700">{s.text}</span>
                </div>
              ))}
            </div>
          )}

          {/* Generated description */}
          {generatedDescription && (
            <div className="bg-white rounded-xl p-3 border border-gray-100">
              <p className="text-sm text-gray-600 mb-2">{t('providerAI.suggestedDescription')}</p>
              <p className="text-sm text-[#111827] italic mb-2">&ldquo;{generatedDescription}&rdquo;</p>
              <button
                onClick={() => onApplyDescription(generatedDescription)}
                className="text-sm text-[#6c8aff] hover:text-[#5b7eff] font-medium transition-colors"
              >
                {t('providerAI.apply')}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
