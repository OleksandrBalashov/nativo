'use client';

import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
import type { Language } from '@/types';

import uk from '@/i18n/uk.json';
import de from '@/i18n/de.json';
import ru from '@/i18n/ru.json';
import en from '@/i18n/en.json';
import tr from '@/i18n/tr.json';
import pl from '@/i18n/pl.json';
import ar from '@/i18n/ar.json';
import ro from '@/i18n/ro.json';

const translations: Record<Language, Record<string, any>> = { uk, de, ru, en, tr, pl, ar, ro };

const STORAGE_KEY = 'nativo-lang';
export const LANG_COOKIE_KEY = 'nativo-lang';
const DEFAULT_LANG: Language = 'uk';
const VALID_LANGS: Language[] = ['uk', 'ru', 'de', 'en', 'tr', 'pl', 'ar', 'ro'];

export const languageNames: Record<Language, string> = {
  uk: 'Українська',
  ru: 'Русский',
  de: 'Deutsch',
  en: 'English',
  tr: 'Türkçe',
  pl: 'Polski',
  ar: 'العربية',
  ro: 'Română',
};

export const languageFlags: Record<Language, string> = {
  uk: '🇺🇦',
  ru: '🇷🇺',
  de: '🇩🇪',
  en: '🇬🇧',
  tr: '🇹🇷',
  pl: '🇵🇱',
  ar: '🇸🇦',
  ro: '🇷🇴',
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextType>({
  language: DEFAULT_LANG,
  setLanguage: () => {},
  // Fallback t() used before the provider mounts — looks up actual translations
  // rather than returning raw keys, so text is never blank/broken on first render.
  t: (key: string, params?: Record<string, string | number>) => {
    const value = getNestedValue(translations[DEFAULT_LANG], key);
    if (value) return interpolate(value, params);
    return key;
  },
});

export function useTranslation() {
  return useContext(LanguageContext);
}

function getNestedValue(obj: Record<string, any>, path: string): string | undefined {
  const keys = path.split('.');
  let current: any = obj;
  for (const key of keys) {
    if (current === undefined || current === null) return undefined;
    current = current[key];
  }
  return typeof current === 'string' ? current : undefined;
}

function interpolate(str: string, params?: Record<string, string | number>): string {
  if (!params) return str;
  return str.replace(/\{(\w+)\}/g, (_, key) => {
    return params[key] !== undefined ? String(params[key]) : `{${key}}`;
  });
}

function setCookie(name: string, value: string, days: number = 365) {
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  document.cookie = `${name}=${value};expires=${expires};path=/;SameSite=Lax`;
}

interface LanguageProviderProps {
  children: ReactNode;
  initialLanguage?: Language;
}

export function LanguageProvider({ children, initialLanguage }: LanguageProviderProps) {
  const [language, setLanguageState] = useState<Language>(initialLanguage || DEFAULT_LANG);

  useEffect(() => {
    // On mount, sync localStorage → cookie if they differ
    let stored = localStorage.getItem(STORAGE_KEY) as Language | null;
    // Fallback: if user had Russian selected, switch to Ukrainian
    if (stored === 'ru') {
      stored = 'uk';
      localStorage.setItem(STORAGE_KEY, 'uk');
    }
    if (stored && VALID_LANGS.includes(stored)) {
      if (stored !== language) {
        setLanguageState(stored);
        document.documentElement.lang = stored;
      }
      // Always ensure cookie is in sync with localStorage
      setCookie(LANG_COOKIE_KEY, stored);
    } else if (initialLanguage) {
      // Server provided a language from cookie, persist to localStorage
      localStorage.setItem(STORAGE_KEY, initialLanguage);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem(STORAGE_KEY, lang);
    setCookie(LANG_COOKIE_KEY, lang);
    document.documentElement.lang = lang;
  }, []);

  const t = useCallback((key: string, params?: Record<string, string | number>): string => {
    const value = getNestedValue(translations[language], key);
    if (value) return interpolate(value, params);
    // Fallback to Ukrainian
    const fallback = getNestedValue(translations.uk, key);
    if (fallback) return interpolate(fallback, params);
    return key;
  }, [language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}
