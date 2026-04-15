'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useTranslation } from '@/lib/i18n'
import { AdminTableSkeleton } from '@/components/ui/skeleton'
import { Sparkles, Trash2, ChevronDown, Square } from 'lucide-react'

interface SEOPage {
  id: string
  slug: string
  title: string
  h1: string
  city: string | null
  country: string
  language: string | null
  providers_count: number
  content: string | null
  is_published: boolean
  updated_at: string
}

export default function AdminSEOPage() {
  const router = useRouter()
  const supabase = createClient()
  const { t } = useTranslation()
  const [isAdmin, setIsAdmin] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [pages, setPages] = useState<SEOPage[]>([])
  const [generating, setGenerating] = useState(false)
  const [genProgress, setGenProgress] = useState<{ done: number; total: number } | null>(null)
  const [result, setResult] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [filter, setFilter] = useState<'all' | 'empty' | 'filled'>('all')
  const abortRef = useRef(false)

  useEffect(() => {
    const checkAdmin = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }

      const { data: profile } = await (supabase as any)
        .from('users').select('is_admin').eq('id', user.id).single()
      if (!profile?.is_admin) { router.push('/'); return }

      setIsAdmin(true)
      loadPages()
    }
    checkAdmin()
  }, [])

  const loadPages = async () => {
    // PostgREST hard-caps at 1000 rows per request — paginate to load all
    const all: SEOPage[] = []
    const BATCH = 1000
    let from = 0
    while (true) {
      const { data } = await (supabase as any)
        .from('seo_landing_pages')
        .select('id, slug, title, h1, city, country, language, providers_count, content, is_published, updated_at')
        .order('language', { ascending: true })
        .order('country', { ascending: true })
        .order('updated_at', { ascending: false })
        .range(from, from + BATCH - 1)
      if (!data || data.length === 0) break
      all.push(...data)
      if (data.length < BATCH) break
      from += BATCH
    }
    setPages(all)
    setIsLoading(false)
  }

  const handleGenerate = async () => {
    abortRef.current = false
    setGenerating(true)
    setResult(null)
    setGenProgress(null)

    let totalDone = 0
    const BATCH = 10

    try {
      while (true) {
        if (abortRef.current) break

        const res = await fetch('/api/admin/seo-generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ limit: BATCH }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error)

        totalDone += data.generated ?? 0
        setGenProgress({ done: totalDone, total: emptyCount })

        if (!data.total || data.total === 0 || data.generated === 0) break
      }

      setResult({
        type: 'success',
        text: abortRef.current
          ? `Остановлено. Сгенерировано ${totalDone} страниц`
          : `Сгенерирован контент для ${totalDone} страниц`,
      })
      loadPages()
    } catch (err) {
      setResult({ type: 'error', text: err instanceof Error ? err.message : 'Generation failed' })
    } finally {
      abortRef.current = false
      setGenerating(false)
      setGenProgress(null)
    }
  }

  const handleStop = () => {
    abortRef.current = true
  }

  const [langFilter, setLangFilter] = useState<string>('all')
  const [deleting, setDeleting] = useState(false)
  const [showDanger, setShowDanger] = useState(false)

  const handleDeleteAll = async () => {
    if (!window.confirm(`Удалить ВСЕ ${pages.length} SEO-страниц? Это действие необратимо.`)) return
    setDeleting(true)
    setResult(null)
    try {
      const { error } = await (supabase as any)
        .from('seo_landing_pages')
        .delete()
        .gte('created_at', '2000-01-01')
      if (error) throw new Error(error.message)
      setResult({ type: 'success', text: `Удалено все SEO-страниц (${pages.length})` })
      loadPages()
    } catch (err) {
      setResult({ type: 'error', text: err instanceof Error ? err.message : 'Delete failed' })
    } finally {
      setDeleting(false)
    }
  }

  const handleDeleteFiltered = async () => {
    if (filteredPages.length === 0) return
    const label = langFilter !== 'all'
      ? `язык ${langFilter.toUpperCase()}`
      : filter !== 'all'
        ? filter === 'empty' ? 'без контента' : 'с контентом'
        : 'текущей выборки'
    if (!window.confirm(`Удалить ${filteredPages.length} страниц (${label})? Это действие необратимо.`)) return
    setDeleting(true)
    setResult(null)
    try {
      const ids = filteredPages.map(p => p.id)
      // Delete in chunks of 100 to avoid URL length limits
      for (let i = 0; i < ids.length; i += 100) {
        const chunk = ids.slice(i, i + 100)
        const { error } = await (supabase as any)
          .from('seo_landing_pages')
          .delete()
          .in('id', chunk)
        if (error) throw new Error(error.message)
      }
      setResult({ type: 'success', text: `Удалено ${filteredPages.length} страниц` })
      loadPages()
    } catch (err) {
      setResult({ type: 'error', text: err instanceof Error ? err.message : 'Delete failed' })
    } finally {
      setDeleting(false)
    }
  }

  const isEmpty = (p: SEOPage) => !p.content || p.content.length < 100

  const filteredPages = pages.filter(p => {
    if (filter === 'empty' && !isEmpty(p)) return false
    if (filter === 'filled' && isEmpty(p)) return false
    if (langFilter !== 'all' && p.language !== langFilter) return false
    return true
  })

  const emptyCount = pages.filter(isEmpty).length
  const filledCount = pages.length - emptyCount
  // Sorted by immigrant community size in Germany/Europe (descending)
  const LANG_ORDER = ['uk', 'ru', 'tr', 'ar', 'pl', 'ro', 'de', 'en']
  const langs = [...new Set(pages.map(p => p.language).filter((l): l is string => Boolean(l)))]
    .sort((a, b) => {
      const ai = LANG_ORDER.indexOf(a)
      const bi = LANG_ORDER.indexOf(b)
      if (ai === -1 && bi === -1) return a.localeCompare(b)
      if (ai === -1) return 1
      if (bi === -1) return -1
      return ai - bi
    }) as string[]

  if (isLoading) return <AdminTableSkeleton />
  if (!isAdmin) return null

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-8">
          <nav className="inline-flex items-center gap-1.5 text-sm text-gray-500 mb-4 leading-none">
            <Link href="/admin" className="inline-flex items-center hover:text-[#5b7eff] transition-colors">{t('admin.title')}</Link>
            <span className="text-gray-400" aria-hidden>/</span>
            <span className="text-[#111827]">{t('admin.sections.seo')}</span>
          </nav>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-[#111827]">{t('admin.seo.title')}</h1>
              <p className="text-gray-500 mt-2">
                {t('admin.seo.subtitle', { total: String(pages.length), empty: String(emptyCount), filled: String(filledCount) })}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {generating && (
                <button
                  onClick={handleStop}
                  className="flex items-center gap-2 px-4 py-2.5 bg-white border border-red-300 text-red-600 rounded-xl hover:bg-red-50 transition-colors text-sm"
                >
                  <Square size={14} fill="currentColor" />
                  Стоп
                </button>
              )}
              <button
                onClick={handleGenerate}
                disabled={generating || emptyCount === 0}
                className="flex items-center gap-2 px-6 py-2.5 bg-[#6c8aff] text-white rounded-xl hover:bg-[#5b7eff] transition-colors disabled:opacity-50"
              >
                <Sparkles size={18} className={generating ? 'animate-spin' : ''} />
                {generating
                  ? genProgress
                    ? `${genProgress.done} / ${emptyCount}...`
                    : t('admin.seo.generating')
                  : `${t('admin.seo.generateButton')} (${emptyCount})`
                }
              </button>
            </div>
          </div>
        </div>

        {genProgress && (
          <div className="mb-6 px-4 py-3 rounded-xl bg-blue-50 border border-blue-200">
            <div className="flex justify-between text-sm text-blue-700 mb-2">
              <span>Генерация контента...</span>
              <span>{genProgress.done} / {emptyCount}</span>
            </div>
            <div className="w-full bg-blue-100 rounded-full h-2">
              <div
                className="bg-[#6c8aff] h-2 rounded-full transition-all duration-500"
                style={{ width: `${Math.min((genProgress.done / emptyCount) * 100, 100)}%` }}
              />
            </div>
          </div>
        )}

        {result && !genProgress && (
          <div className={`mb-6 px-4 py-3 rounded-xl text-sm ${
            result.type === 'success'
              ? 'bg-green-50 text-green-600 border border-green-200'
              : 'bg-red-500/10 text-red-400 border border-red-500/20'
          }`}>
            {result.text}
          </div>
        )}

        {/* Filter tabs */}
        <div className="flex flex-wrap gap-2 mb-4">
          {(['all', 'empty', 'filled'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 text-sm rounded-xl transition-colors ${
                filter === f
                  ? 'bg-[#6c8aff] text-white'
                  : 'bg-white/65 backdrop-blur-md border border-white/60 text-gray-600 hover:bg-white/88 hover:border-white/80'
              }`}
            >
              {f === 'all' && `${t('admin.seo.filterAll')} (${pages.length})`}
              {f === 'empty' && `${t('admin.seo.filterEmpty')} (${emptyCount})`}
              {f === 'filled' && `${t('admin.seo.filterFilled')} (${filledCount})`}
            </button>
          ))}
        </div>

        {/* Language filter */}
        <div className="flex flex-wrap gap-2 mb-6">
          <button
            onClick={() => setLangFilter('all')}
            className={`px-3 py-1.5 text-xs rounded-lg transition-colors ${
              langFilter === 'all'
                ? 'bg-gray-800 text-white'
                : 'bg-white/65 backdrop-blur-md border border-white/60 text-gray-600 hover:bg-white/88 hover:border-white/80'
            }`}
          >
            Все языки ({pages.length})
          </button>
          {langs.map(lang => {
            const count = pages.filter(p => p.language === lang).length
            const emptyLang = pages.filter(p => p.language === lang && isEmpty(p)).length
            const labels: Record<string, string> = { uk: 'UK', ru: 'RU', tr: 'TR', ar: 'AR', pl: 'PL', ro: 'RO', de: 'DE', en: 'EN' }
            return (
              <button
                key={lang}
                onClick={() => setLangFilter(lang)}
                className={`px-3 py-1.5 text-xs rounded-lg transition-colors ${
                  langFilter === lang
                    ? 'bg-gray-800 text-white'
                    : 'bg-white/65 backdrop-blur-md border border-white/60 text-gray-600 hover:bg-white/88 hover:border-white/80'
                }`}
              >
                {labels[lang] || lang.toUpperCase()} ({count}{emptyLang > 0 ? `, ${emptyLang} пустых` : ''})
              </button>
            )
          })}
        </div>

        {/* Danger Zone */}
        <div className="mb-6 border border-red-200 rounded-xl overflow-hidden">
          <button
            onClick={() => setShowDanger(v => !v)}
            className="w-full flex items-center justify-between px-4 py-3 bg-red-50 text-red-700 text-sm font-medium hover:bg-red-100 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Trash2 size={15} />
              Удаление страниц
            </div>
            <ChevronDown size={15} className={`transition-transform ${showDanger ? 'rotate-180' : ''}`} />
          </button>
          {showDanger && (
            <div className="px-4 py-4 bg-white flex flex-wrap gap-3">
              <button
                onClick={handleDeleteAll}
                disabled={deleting || pages.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white text-sm rounded-xl hover:bg-red-700 transition-colors disabled:opacity-50"
              >
                <Trash2 size={14} />
                Удалить все ({pages.length})
              </button>
              <button
                onClick={handleDeleteFiltered}
                disabled={deleting || filteredPages.length === 0 || filteredPages.length === pages.length}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-red-300 text-red-600 text-sm rounded-xl hover:bg-red-50 transition-colors disabled:opacity-50"
              >
                <Trash2 size={14} />
                Удалить выбранные ({filteredPages.length})
                {langFilter !== 'all' && <span className="text-xs opacity-70">— {langFilter.toUpperCase()}</span>}
                {langFilter === 'all' && filter !== 'all' && <span className="text-xs opacity-70">— {filter === 'empty' ? 'без контента' : 'с контентом'}</span>}
              </button>
              <p className="w-full text-xs text-gray-400 mt-1">
                Используйте фильтры выше для выбора страниц по языку или статусу контента перед удалением.
              </p>
            </div>
          )}
        </div>

        {/* Pages list */}
        <div className="space-y-2">
          {filteredPages.map(page => (
            <div key={page.id} className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-xl p-4 flex items-center justify-between">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-medium text-[#111827] truncate">{page.h1}</h3>
                  <span className={`px-2 py-0.5 text-xs rounded-full ${
                    page.content && page.content.length >= 100
                      ? 'bg-green-50 text-green-600 border border-green-200'
                      : 'bg-amber-50 text-amber-600 border border-amber-200'
                  }`}>
                    {page.content && page.content.length >= 100 ? 'AI' : t('admin.seo.noContent')}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-gray-500">
                  <span className="font-mono text-[#6c8aff]">/s/{page.slug}</span>
                  <span>{page.country} {page.city && `/ ${page.city}`}</span>
                  <span>{page.language?.toUpperCase()}</span>
                  <span>{page.providers_count} providers</span>
                </div>
              </div>
              <Link
                href={`/s/${page.slug}`}
                target="_blank"
                className="text-sm text-[#6c8aff] hover:text-[#5b7eff] ml-4"
              >
                {t('admin.seo.view')}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
