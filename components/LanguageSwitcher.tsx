'use client';

import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { useTranslation, languageNames } from '@/lib/i18n';
import type { Language } from '@/types';

const languages: Language[] = ['uk', 'de', 'en', 'tr', 'pl', 'ar', 'ro'];

export function LanguageSwitcher() {
  const { language, setLanguage } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm text-gray-500 hover:text-gray-900 hover:bg-[#f3f4f6] rounded-xl transition-all duration-300"
        aria-label="Change language"
      >
        <span className="text-xs font-medium uppercase">{language}</span>
        <ChevronDown size={12} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1 w-44 bg-white rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.12),0_2px_8px_rgba(0,0,0,0.08)] border border-gray-200/80 py-1 z-[9999] animate-fade-in">
          {languages.map((lang) => (
            <button
              key={lang}
              onClick={() => {
                setLanguage(lang);
                setIsOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors duration-300 ${
                lang === language
                  ? 'bg-[#6c8aff]/10 text-[#5b7eff] font-medium'
                  : 'text-gray-900 hover:bg-[#f3f4f6]'
              }`}
            >
              <span>{languageNames[lang]}</span>
              {lang === language && (
                <Check size={16} className="ml-auto text-[#6c8aff]" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
