import React, { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Language } from './types';

import uk from '../i18n/uk.json';
import de from '../i18n/de.json';
import ru from '../i18n/ru.json';
import en from '../i18n/en.json';
import tr from '../i18n/tr.json';
import pl from '../i18n/pl.json';
import ar from '../i18n/ar.json';
import ro from '../i18n/ro.json';

const translations: Record<Language, Record<string, any>> = { uk, de, ru, en, tr, pl, ar, ro };

const STORAGE_KEY = 'nativo-lang';
const DEFAULT_LANG: Language = 'uk';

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
  t: (key: string) => key,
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

interface LanguageProviderProps {
  children: ReactNode;
}

export function LanguageProvider({ children }: LanguageProviderProps) {
  const [language, setLanguageState] = useState<Language>(DEFAULT_LANG);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((stored) => {
      if (stored && translations[stored as Language]) {
        setLanguageState(stored as Language);
      }
    });
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    AsyncStorage.setItem(STORAGE_KEY, lang);
  }, []);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>): string => {
      const value = getNestedValue(translations[language], key);
      if (value) return interpolate(value, params);
      const fallback = getNestedValue(translations.uk, key);
      if (fallback) return interpolate(fallback, params);
      return key;
    },
    [language]
  );

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}
