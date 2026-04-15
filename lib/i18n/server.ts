import { cookies } from 'next/headers';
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
const DEFAULT_LANG: Language = 'uk';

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

export async function getTranslations() {
  const cookieStore = await cookies();
  let lang = (cookieStore.get(STORAGE_KEY)?.value as Language) || DEFAULT_LANG;
  // Fallback: if user had Russian selected, switch to Ukrainian
  if (lang === 'ru') lang = 'uk';
  const currentTranslations = translations[lang] || translations[DEFAULT_LANG];

  const t = (key: string, params?: Record<string, string | number>): string => {
    const value = getNestedValue(currentTranslations, key);
    if (value) return interpolate(value, params);
    // Fallback to Ukrainian
    const fallback = getNestedValue(translations.uk, key);
    if (fallback) return interpolate(fallback, params);
    return key;
  };

  return t;
}
