/**
 * Server-side translation utility using Google Translate free endpoint.
 * Used for pre-translating provider descriptions when they are saved.
 */

export const SUPPORTED_LANGUAGES = ['en', 'uk', 'ru', 'de'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export type TranslationMap = Partial<Record<SupportedLanguage, string>>;

/**
 * Translate a single text to a target language.
 * Returns the original text on failure rather than throwing.
 */
export async function translateText(
  text: string,
  targetLang: SupportedLanguage,
): Promise<string> {
  if (!text?.trim()) return text;

  try {
    const url = new URL('https://translate.googleapis.com/translate_a/single');
    url.searchParams.set('client', 'gtx');
    url.searchParams.set('sl', 'auto');
    url.searchParams.set('tl', targetLang);
    url.searchParams.set('dt', 't');
    url.searchParams.set('q', text);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let response: Response;
    try {
      response = await fetch(url.toString(), { signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) return text;

    const data = await response.json();
    const translated: string = data[0]
      .map((item: [string]) => item[0])
      .join('');

    return translated || text;
  } catch {
    return text;
  }
}

/**
 * Translate text into all supported languages concurrently.
 * Always returns an object with all 4 language keys.
 * Falls back to original text for any language that fails.
 */
export async function translateToAllLanguages(
  text: string,
): Promise<TranslationMap> {
  if (!text?.trim()) return {};

  const results = await Promise.allSettled(
    SUPPORTED_LANGUAGES.map((lang) => translateText(text, lang)),
  );

  const translations: TranslationMap = {};
  SUPPORTED_LANGUAGES.forEach((lang, i) => {
    const result = results[i];
    translations[lang] = result.status === 'fulfilled' ? result.value : text;
  });

  return translations;
}
