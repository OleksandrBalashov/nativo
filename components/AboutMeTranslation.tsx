'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/lib/i18n';
import { TranslationIcon, DocumentIcon } from '@/components/icons/CategoryIcons';

interface AboutMeTranslationProps {
  originalText: string;
  /** Pre-translated text keyed by language code. When available, avoids an API round-trip. */
  translations?: Record<string, string>;
}

export function AboutMeTranslation({ originalText, translations }: AboutMeTranslationProps) {
  const { t, language } = useTranslation();

  // Use pre-translated text for current language when available
  const preTranslated = translations?.[language] || null;

  const [translatedText, setTranslatedText] = useState<string | null>(preTranslated);
  const [isTranslating, setIsTranslating] = useState(false);
  // If we already have a translation, show it immediately (no button click needed)
  const [showOriginal, setShowOriginal] = useState(!preTranslated);
  const [error, setError] = useState<string | null>(null);

  async function handleTranslate() {
    setIsTranslating(true);
    setError(null);

    try {
      const response = await fetch('/api/translate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: originalText,
          targetLang: language,
        }),
      });

      if (!response.ok) {
        throw new Error('Translation failed');
      }

      const data = await response.json();
      setTranslatedText(data.translatedText);
      setShowOriginal(false);
    } catch (err) {
      console.error('Translation error:', err);
      setError(t('providers.profile.translationError'));
    } finally {
      setIsTranslating(false);
    }
  }

  function handleShowOriginal() {
    setShowOriginal(true);
  }

  function handleShowTranslation() {
    if (translatedText) {
      setShowOriginal(false);
    } else {
      handleTranslate();
    }
  }

  return (
    <div>
      <p className="text-gray-900 whitespace-pre-line mb-4">
        {showOriginal ? originalText : translatedText}
      </p>

      <div className="flex gap-2">
        {showOriginal ? (
          <Button
            variant="outline"
            size="sm"
            onClick={handleShowTranslation}
            disabled={isTranslating}
            className="border-gray-200 hover:border-gray-300 text-gray-500 hover:text-gray-900"
          >
            {isTranslating ? (
              <>
                <Loader2 size={16} className="mr-2 animate-spin" />
                {t('providers.profile.translating')}
              </>
            ) : (
              <>
                <TranslationIcon size={16} className="mr-1" />
                {t('providers.profile.translate')}
              </>
            )}
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={handleShowOriginal}
            className="border-gray-200 hover:border-gray-300 text-gray-500 hover:text-gray-900"
          >
            <DocumentIcon size={16} className="mr-1" />
            {t('providers.profile.showOriginal')}
          </Button>
        )}
      </div>

      {error && (
        <p className="text-sm text-red-400 mt-2">{error}</p>
      )}
    </div>
  );
}
