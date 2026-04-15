'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { useGeolocation } from '@/hooks/useGeolocation';
import { useTranslation } from '@/lib/i18n';
import { Search, User, Lightbulb, Clock, MapPin, Loader2, Briefcase } from 'lucide-react';

interface Suggestion {
  text: string;
  type: 'category' | 'provider' | 'skill' | 'recent';
  slug?: string;
}

const RECENT_SEARCHES_KEY = 'nativo_recent_searches';
const MAX_RECENT = 5;

function getRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    return JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveRecentSearch(query: string): void {
  if (typeof window === 'undefined' || !query.trim()) return;
  try {
    const recent = getRecentSearches().filter((s) => s !== query.trim());
    recent.unshift(query.trim());
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(recent.slice(0, MAX_RECENT)));
  } catch {
    // Ignore storage errors
  }
}

export function HeroSearch() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const { city, loading: geoLoading, error: geoError, detectLocation, hasLocation } = useGeolocation();
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  // Animated placeholder
  const examples = [0, 1, 2, 3].map(i => t(`home.hero.searchExamples.${i}`)).filter(Boolean);
  const [exampleIndex, setExampleIndex] = useState(0);
  const [placeholderVisible, setPlaceholderVisible] = useState(true);

  useEffect(() => {
    if (examples.length <= 1) return;
    const interval = setInterval(() => {
      setPlaceholderVisible(false);
      setTimeout(() => {
        setExampleIndex(prev => (prev + 1) % examples.length);
        setPlaceholderVisible(true);
      }, 350);
    }, 3000);
    return () => clearInterval(interval);
  }, [examples.length]);

  // Fetch suggestions when search text changes
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!search.trim() || search.trim().length < 2) {
      if (isFocused && !search.trim()) {
        const recent = getRecentSearches();
        if (recent.length > 0) {
          setSuggestions(recent.map((s) => ({ text: s, type: 'recent' as const })));
          setShowSuggestions(true);
        } else {
          setSuggestions([]);
          setShowSuggestions(false);
        }
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
      }
      return;
    }

    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search/suggestions?q=${encodeURIComponent(search.trim())}`);
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.suggestions || []);
          setShowSuggestions(data.suggestions && data.suggestions.length > 0);
        }
      } catch {
        // Silently fail
      }
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [search, isFocused]);

  // Close suggestions on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSearch = useCallback((query?: string) => {
    const searchText = query || search;
    const params = new URLSearchParams();
    if (searchText.trim()) {
      params.set('search', searchText.trim());
      saveRecentSearch(searchText.trim());
    }
    if (city) {
      params.set('city', city);
    }
    const queryString = params.toString();
    setShowSuggestions(false);
    router.push(`/providers${queryString ? `?${queryString}` : ''}`);
  }, [search, city, router]);

  const handleSelectSuggestion = useCallback((suggestion: Suggestion) => {
    setSearch(suggestion.text);
    handleSearch(suggestion.text);
  }, [handleSearch]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
        if (highlightedIndex >= 0 && highlightedIndex < suggestions.length) {
          handleSelectSuggestion(suggestions[highlightedIndex]);
        } else {
          handleSearch();
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex((prev) =>
          prev < suggestions.length - 1 ? prev + 1 : 0
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex((prev) =>
          prev > 0 ? prev - 1 : suggestions.length - 1
        );
      } else if (e.key === 'Escape') {
        setShowSuggestions(false);
      }
    },
    [handleSearch, handleSelectSuggestion, suggestions, highlightedIndex]
  );

  const getSuggestionIcon = (type: string) => {
    switch (type) {
      case 'category':
        return <Briefcase size={16} className="text-[#5b7eff]" />;
      case 'provider':
        return <User size={16} className="text-[#22c55e]" />;
      case 'skill':
        return <Lightbulb size={16} className="text-amber-400" />;
      case 'recent':
        return <Clock size={16} className="text-gray-500" />;
      default:
        return null;
    }
  };

  const getSuggestionLabel = (type: string) => {
    switch (type) {
      case 'category': return t('home.hero.suggestionCategory');
      case 'provider': return t('home.hero.suggestionProvider');
      case 'skill': return t('home.hero.suggestionSkill');
      case 'recent': return '';
      default: return '';
    }
  };

  return (
    <search className="relative max-w-2xl mx-auto" ref={containerRef}>
      <form
        role="search"
        aria-label={t('home.hero.searchPlaceholder')}
        onSubmit={(e) => { e.preventDefault(); handleSearch(); }}
        className={`relative flex items-center gap-2 p-2 bg-white rounded-2xl border transition-all duration-300 ${
          isFocused ? 'border-[#6c8aff]/50 ring-1 ring-[#6c8aff]/20' : 'border-gray-200'
        }`}
      >
        {/* Search Icon */}
        <div className="pl-4 text-gray-500" aria-hidden="true">
          <Search size={24} />
        </div>

        {/* Input with animated placeholder */}
        <div className="relative flex-1 flex items-center">
          {!search && !isFocused && (
            <span
              className="absolute left-2 pointer-events-none text-gray-400 text-lg select-none transition-opacity duration-300"
              style={{ opacity: placeholderVisible ? 1 : 0 }}
              aria-hidden="true"
            >
              {examples[exampleIndex]}
            </span>
          )}
          <input
            type="search"
            placeholder={isFocused ? t('home.hero.searchPlaceholder') : ''}
            className="flex-1 w-full py-3 px-2 bg-transparent text-gray-900 placeholder:text-gray-400 focus:outline-none text-lg"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setHighlightedIndex(-1);
            }}
            onKeyDown={handleKeyDown}
            onFocus={() => {
              setIsFocused(true);
              if (!search.trim()) {
                const recent = getRecentSearches();
                if (recent.length > 0) {
                  setSuggestions(recent.map((s) => ({ text: s, type: 'recent' as const })));
                  setShowSuggestions(true);
                }
              }
            }}
            onBlur={() => setIsFocused(false)}
            role="combobox"
            aria-expanded={showSuggestions}
            aria-controls="hero-search-suggestions"
            aria-haspopup="listbox"
            aria-label={t('home.hero.searchPlaceholder')}
            aria-activedescendant={highlightedIndex >= 0 ? `suggestion-${highlightedIndex}` : undefined}
            autoComplete="off"
          />
        </div>

        {/* Search Button */}
        <button
          type="submit"
          className="shrink-0 px-4 sm:px-8 py-3 bg-[#6c8aff] hover:bg-[#5b7eff] text-white font-medium rounded-xl transition-colors duration-300 flex items-center"
        >
          <Search size={20} className="sm:mr-2" />
          <span className="hidden sm:inline">{t('home.hero.searchButton')}</span>
        </button>
      </form>

      {/* Autocomplete Suggestions Dropdown */}
      {showSuggestions && suggestions.length > 0 && (
        <div className="absolute left-0 right-0 mt-2 mx-auto max-w-2xl bg-white rounded-2xl border border-gray-200/80 overflow-hidden z-50 shadow-[0_8px_32px_rgba(0,0,0,0.12),0_2px_8px_rgba(0,0,0,0.08)]">
          {suggestions[0]?.type === 'recent' && (
            <div className="px-4 py-2 text-xs font-medium text-gray-500 uppercase tracking-wider bg-[#f3f4f6] border-b border-gray-200">
              {t('home.hero.recentSearches')}
            </div>
          )}
          <ul id="hero-search-suggestions" role="listbox" className="py-1">
            {suggestions.map((suggestion, index) => (
              <li
                id={`suggestion-${index}`}
                key={`${suggestion.type}-${suggestion.text}-${index}`}
                role="option"
                aria-selected={index === highlightedIndex}
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelectSuggestion(suggestion);
                }}
                onMouseEnter={() => setHighlightedIndex(index)}
                className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors duration-300 ${
                  index === highlightedIndex ? 'bg-[#f3f4f6]' : ''
                }`}
              >
                {getSuggestionIcon(suggestion.type)}
                <span className="flex-1 text-sm text-gray-500 truncate">{suggestion.text}</span>
                {getSuggestionLabel(suggestion.type) && (
                  <span className="text-xs text-gray-500 shrink-0">{getSuggestionLabel(suggestion.type)}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Location and Helper text */}
      <div className="flex items-center justify-center gap-4 mt-3">
        {hasLocation ? (
          <span className="text-[#22c55e] text-sm flex items-center gap-1">
            <MapPin size={16} />
            {city}
          </span>
        ) : (
          <button
            type="button"
            onClick={detectLocation}
            disabled={geoLoading}
            className="text-gray-500 hover:text-gray-500 text-sm flex items-center gap-1 transition-colors duration-300 disabled:opacity-50"
          >
            {geoLoading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>{t('home.hero.detecting')}</span>
              </>
            ) : (
              <>
                <MapPin size={16} />
                <span>{t('home.hero.detectCity')}</span>
              </>
            )}
          </button>
        )}
        <span className="text-gray-600">&bull;</span>
        <p className="text-gray-500 text-sm">
          {t('home.hero.verifiedCount')}
        </p>
      </div>
    </search>
  );
}
