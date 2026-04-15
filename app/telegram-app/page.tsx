'use client'

import { useState, useEffect, useCallback } from 'react'
import { Search, MapPin, Star, ChevronRight, Filter } from 'lucide-react'

interface TelegramWebApp {
  ready: () => void
  expand: () => void
  close: () => void
  MainButton: {
    text: string
    show: () => void
    hide: () => void
    onClick: (cb: () => void) => void
  }
  BackButton: {
    show: () => void
    hide: () => void
    onClick: (cb: () => void) => void
  }
  themeParams: {
    bg_color?: string
    text_color?: string
    hint_color?: string
    link_color?: string
    button_color?: string
    button_text_color?: string
    secondary_bg_color?: string
  }
  initDataUnsafe?: {
    user?: {
      id: number
      first_name: string
      last_name?: string
      username?: string
      language_code?: string
    }
    start_param?: string
  }
  openLink: (url: string) => void
  colorScheme: 'light' | 'dark'
}

interface Provider {
  id: string
  title: string
  city: string
  rating: number
  reviews_count: number
  price_from: number | null
  price_to: number | null
  languages_spoken: string[]
  users: { full_name: string; avatar_url: string | null }
  categories: { name_uk: string; name_ru: string; name_de: string; name_en: string; slug: string }
}

interface Category {
  id: number
  name_uk: string
  name_ru: string
  name_en: string
  slug: string
  icon: string | null
  parent_id: number | null
}

const LANG_MAP: Record<string, string> = {
  uk: '🇺🇦', ru: '🇷🇺', de: '🇩🇪', en: '🇬🇧', pl: '🇵🇱', cs: '🇨🇿',
}

export default function TelegramMiniApp() {
  const [tg, setTg] = useState<TelegramWebApp | null>(null)
  const [lang, setLang] = useState<string>('uk')
  const [providers, setProviders] = useState<Provider[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null)
  const [showFilters, setShowFilters] = useState(false)

  useEffect(() => {
    const telegram = (window as any).Telegram?.WebApp as TelegramWebApp | undefined
    if (telegram) {
      telegram.ready()
      telegram.expand()
      setTg(telegram)

      // Detect user language
      const userLang = telegram.initDataUnsafe?.user?.language_code
      if (userLang === 'ru' || userLang === 'uk' || userLang === 'de' || userLang === 'en') {
        setLang(userLang)
      }

      // Handle deep link
      const startParam = telegram.initDataUnsafe?.start_param
      if (startParam?.startsWith('provider_')) {
        const providerId = startParam.replace('provider_', '')
        const siteUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://nativo.eu'
        telegram.openLink(`${siteUrl}/providers/${providerId}`)
      }
    }

    loadData()
  }, [])

  const loadData = useCallback(async () => {
    try {
      const [provRes, catRes] = await Promise.all([
        fetch('/api/telegram/mini-app/providers?limit=20'),
        fetch('/api/telegram/mini-app/providers?type=categories'),
      ])
      if (provRes.ok) {
        const data = await provRes.json()
        setProviders(data.providers || [])
      }
      if (catRes.ok) {
        const data = await catRes.json()
        setCategories(data.categories || [])
      }
    } catch {
      // silently fail
    } finally {
      setLoading(false)
    }
  }, [])

  async function searchProviders() {
    setLoading(true)
    try {
      const params = new URLSearchParams({ limit: '20' })
      if (search) params.set('q', search)
      if (selectedCategory) params.set('category', selectedCategory.toString())

      const res = await fetch(`/api/telegram/mini-app/providers?${params}`)
      if (res.ok) {
        const data = await res.json()
        setProviders(data.providers || [])
      }
    } catch {
      // silently fail
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      searchProviders()
    }, 300)
    return () => clearTimeout(timer)
  }, [search, selectedCategory])

  const t = useCallback((key: string): string => {
    const translations: Record<string, Record<string, string>> = {
      'search': { uk: 'Пошук майстрів...', ru: 'Поиск мастеров...', de: 'Fachleute suchen...', en: 'Search providers...' },
      'allCategories': { uk: 'Всі категорії', ru: 'Все категории', de: 'Alle Kategorien', en: 'All categories' },
      'providers': { uk: 'Майстри', ru: 'Мастера', de: 'Fachleute', en: 'Providers' },
      'noResults': { uk: 'Нічого не знайдено', ru: 'Ничего не найдено', de: 'Keine Ergebnisse', en: 'No results found' },
      'reviews': { uk: 'відгуків', ru: 'отзывов', de: 'Bewertungen', en: 'reviews' },
      'from': { uk: 'від', ru: 'от', de: 'ab', en: 'from' },
      'openProfile': { uk: 'Відкрити профіль', ru: 'Открыть профиль', de: 'Profil öffnen', en: 'View profile' },
      'loading': { uk: 'Завантаження...', ru: 'Загрузка...', de: 'Laden...', en: 'Loading...' },
      'filters': { uk: 'Фільтри', ru: 'Фильтры', de: 'Filter', en: 'Filters' },
    }
    return translations[key]?.[lang] || translations[key]?.['en'] || key
  }, [lang])

  function getCatName(cat: Category): string {
    const key = `name_${lang}` as keyof Category
    return (cat[key] as string) || cat.name_en || cat.name_uk
  }

  function openProvider(id: string) {
    const siteUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://nativo.eu'
    if (tg) {
      tg.openLink(`${siteUrl}/providers/${id}`)
    } else {
      window.open(`/providers/${id}`, '_blank')
    }
  }

  const isDark = tg?.colorScheme === 'dark'
  const tp = tg?.themeParams || {}

  const styles = {
    bg: tp.bg_color || (isDark ? '#1a1a1a' : '#f8fafc'),
    secondaryBg: tp.secondary_bg_color || (isDark ? '#2a2a2a' : '#ffffff'),
    text: tp.text_color || (isDark ? '#ffffff' : '#111827'),
    hint: tp.hint_color || (isDark ? '#999999' : '#6b7280'),
    link: tp.link_color || '#6c8aff',
    button: tp.button_color || '#6c8aff',
    buttonText: tp.button_text_color || '#ffffff',
  }

  const parentCategories = categories.filter(c => !c.parent_id)

  return (
    <div className="min-h-screen" style={{ backgroundColor: styles.bg, color: styles.text }}>
      {/* Header */}
      <div className="sticky top-0 z-10 px-4 pt-3 pb-2" style={{ backgroundColor: styles.bg }}>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#6c8aff] to-[#5b7eff] flex items-center justify-center">
            <span className="text-white font-bold text-sm">N</span>
          </div>
          <span className="font-semibold text-base" style={{ color: styles.text }}>
            Nativo
          </span>
        </div>

        {/* Search */}
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: styles.hint }} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('search')}
            className="w-full pl-9 pr-10 py-2.5 rounded-xl text-sm outline-none border transition-colors"
            style={{
              backgroundColor: styles.secondaryBg,
              color: styles.text,
              borderColor: isDark ? '#333' : '#e5e7eb',
            }}
          />
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg transition-colors"
            style={{ backgroundColor: selectedCategory ? styles.link + '20' : 'transparent' }}
          >
            <Filter size={16} style={{ color: selectedCategory ? styles.link : styles.hint }} />
          </button>
        </div>

        {/* Category filters */}
        {showFilters && (
          <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
            <button
              onClick={() => setSelectedCategory(null)}
              className="flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors border"
              style={{
                backgroundColor: !selectedCategory ? styles.link : 'transparent',
                color: !selectedCategory ? styles.buttonText : styles.hint,
                borderColor: !selectedCategory ? styles.link : (isDark ? '#444' : '#e5e7eb'),
              }}
            >
              {t('allCategories')}
            </button>
            {parentCategories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(selectedCategory === cat.id ? null : cat.id)}
                className="flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors border whitespace-nowrap"
                style={{
                  backgroundColor: selectedCategory === cat.id ? styles.link : 'transparent',
                  color: selectedCategory === cat.id ? styles.buttonText : styles.hint,
                  borderColor: selectedCategory === cat.id ? styles.link : (isDark ? '#444' : '#e5e7eb'),
                }}
              >
                {cat.icon || ''} {getCatName(cat)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Provider list */}
      <div className="px-4 pb-4 space-y-2">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: styles.hint, borderTopColor: styles.link }} />
          </div>
        ) : providers.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-sm" style={{ color: styles.hint }}>{t('noResults')}</p>
          </div>
        ) : (
          providers.map((provider) => (
            <button
              key={provider.id}
              onClick={() => openProvider(provider.id)}
              className="w-full text-left rounded-2xl p-3.5 transition-all active:scale-[0.98] border"
              style={{
                backgroundColor: styles.secondaryBg,
                borderColor: isDark ? '#333' : '#e5e7eb',
              }}
            >
              <div className="flex items-start gap-3">
                {/* Avatar */}
                <div className="w-11 h-11 rounded-xl overflow-hidden flex-shrink-0 bg-gradient-to-br from-[#6c8aff] to-[#5b7eff] flex items-center justify-center">
                  {provider.users?.avatar_url ? (
                    <img src={provider.users.avatar_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-white font-semibold text-sm">
                      {(provider.users?.full_name || '?')[0]}
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-sm truncate" style={{ color: styles.text }}>
                      {provider.users?.full_name}
                    </h3>
                    <ChevronRight size={16} style={{ color: styles.hint }} className="flex-shrink-0" />
                  </div>

                  <p className="text-xs truncate mt-0.5" style={{ color: styles.hint }}>
                    {provider.title}
                  </p>

                  <div className="flex items-center gap-3 mt-1.5">
                    <span className="flex items-center gap-1 text-xs">
                      <Star size={12} className="fill-amber-400 text-amber-400" />
                      <span style={{ color: styles.text }}>{Number(provider.rating).toFixed(1)}</span>
                      <span style={{ color: styles.hint }}>({provider.reviews_count})</span>
                    </span>

                    <span className="flex items-center gap-1 text-xs" style={{ color: styles.hint }}>
                      <MapPin size={12} />
                      {provider.city}
                    </span>

                    {provider.price_from && (
                      <span className="text-xs font-medium" style={{ color: styles.link }}>
                        {t('from')} {provider.price_from}€
                      </span>
                    )}
                  </div>

                  {/* Languages */}
                  {provider.languages_spoken && provider.languages_spoken.length > 0 && (
                    <div className="flex gap-1 mt-1.5">
                      {provider.languages_spoken.slice(0, 4).map((code) => (
                        <span key={code} className="text-xs">
                          {LANG_MAP[code] || code}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  )
}
