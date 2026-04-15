'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from '@/lib/i18n';

interface AutoTranslatedTextProps {
  originalText: string;
  className?: string;
}

export function AutoTranslatedText({ originalText, className }: AutoTranslatedTextProps) {
  const { language } = useTranslation();
  const [translatedText, setTranslatedText] = useState<string>(originalText);
  const [isTranslating, setIsTranslating] = useState(false);

  useEffect(() => {
    // If language is Ukrainian or Russian, show original
    if (language === 'uk' || language === 'ru') {
      setTranslatedText(originalText);
      return;
    }

    // Auto-translate to current interface language
    async function translate() {
      setIsTranslating(true);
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

        if (response.ok) {
          const data = await response.json();
          setTranslatedText(data.translatedText);
        } else {
          setTranslatedText(originalText);
        }
      } catch (err) {
        console.error('Translation error:', err);
        setTranslatedText(originalText);
      } finally {
        setIsTranslating(false);
      }
    }

    translate();
  }, [language, originalText]);

  return (
    <span className={className}>
      {isTranslating ? '...' : translatedText}
    </span>
  );
}
