'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Zap, Loader2, AlertCircle, Send } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { getCitiesForCountry, SUPPORTED_COUNTRIES } from '@/types';
import { useTranslation } from '@/lib/i18n';
import { getCategoryName } from '@/lib/utils';
import Link from 'next/link';

interface DetectedCategory {
  id: number;
  slug: string;
  name_uk: string;
  name_ru: string;
  name_de: string;
  name_en: string;
  icon: string;
}

export default function QuickRequestPage() {
  const router = useRouter();
  const supabase = createClient();
  const { t, language } = useTranslation();

  // Form state - simplified: what, where, when, send
  const [description, setDescription] = useState('');
  const [country, setCountry] = useState('DE');
  const [city, setCity] = useState('');
  const [deadline, setDeadline] = useState('');
  const [isUrgent, setIsUrgent] = useState(false);

  // Category auto-detection
  const [detectedCategories, setDetectedCategories] = useState<DetectedCategory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [detecting, setDetecting] = useState(false);
  const detectTimer = useRef<NodeJS.Timeout | null>(null);

  // UI state
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [userId, setUserId] = useState<string>('');
  const [userCity, setUserCity] = useState<string>('');

  const cities = getCitiesForCountry(country);

  // Check auth and load user preferences
  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        // Load user's city preference
        const { data: userData } = await supabase
          .from('users')
          .select('city, country')
          .eq('id', user.id)
          .single() as { data: any };
        if (userData) {
          if (userData.city) {
            setCity(userData.city);
            setUserCity(userData.city);
          }
          if (userData.country) {
            setCountry(userData.country);
          }
        }
      }
    }
    init();
  }, []);

  // Auto-detect category from description with debounce
  const detectCategory = useCallback(async (text: string) => {
    if (text.length < 5) {
      setDetectedCategories([]);
      setSelectedCategoryId(null);
      return;
    }

    setDetecting(true);
    try {
      const res = await fetch('/api/requests/detect-category', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (data.categories && data.categories.length > 0) {
        setDetectedCategories(data.categories);
        // Auto-select the first (best match) if nothing selected yet
        if (!selectedCategoryId) {
          setSelectedCategoryId(data.categories[0].id);
        }
      } else {
        setDetectedCategories([]);
      }
    } catch {
      // Silent fail for detection
    } finally {
      setDetecting(false);
    }
  }, [selectedCategoryId]);

  const handleDescriptionChange = (text: string) => {
    setDescription(text);
    if (detectTimer.current) clearTimeout(detectTimer.current);
    detectTimer.current = setTimeout(() => detectCategory(text), 500);
  };

  // Submit quick request
  const handleSubmit = async () => {
    if (!description.trim()) {
      setError(t('quickRequest.errors.descriptionRequired'));
      return;
    }
    if (!city) {
      setError(t('quickRequest.errors.cityRequired'));
      return;
    }

    // Redirect to login if not authenticated
    if (!userId) {
      const returnUrl = `/requests/quick?desc=${encodeURIComponent(description)}&city=${encodeURIComponent(city)}`;
      router.push(`/login?returnUrl=${encodeURIComponent(returnUrl)}`);
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      // Use description as both title and description for quick requests
      const title = description.length > 80
        ? description.substring(0, 77) + '...'
        : description;

      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          city,
          category_id: selectedCategoryId,
          deadline: deadline || null,
          is_urgent: isUrgent,
          is_quick: true,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to create request');
      }

      const newRequest = await res.json();
      router.push(`/requests/${newRequest.id}?quick=true`);
    } catch (err: any) {
      setError(err.message || t('quickRequest.errors.submitFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  // Restore params from URL (after login redirect)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const desc = params.get('desc');
    const cityParam = params.get('city');
    if (desc) setDescription(desc);
    if (cityParam) setCity(cityParam);
  }, []);

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative border-b border-gray-200 bg-white">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            <Zap size={16} className="mr-2" />
            {t('quickRequest.badge')}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">
            {t('quickRequest.title')}
          </h1>
          <p className="text-gray-500 mt-2 text-lg">
            {t('quickRequest.subtitle')}
          </p>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Quick Form Card */}
        <div className="bg-white/75 backdrop-blur-xl rounded-2xl border border-white/65 overflow-hidden shadow-sm">
          {/* Step indicators */}
          <div className="flex items-center border-b border-gray-100 px-6 py-3 bg-[#f8fafc]">
            <div className="flex items-center gap-3 text-sm flex-nowrap overflow-x-auto">
              <span className="w-6 h-6 rounded-full bg-[#6c8aff] text-white flex items-center justify-center text-xs font-bold">1</span>
              <span className="text-gray-600">{t('quickRequest.step1')}</span>
              <span className="text-gray-300 mx-1">→</span>
              <span className="w-6 h-6 rounded-full bg-gray-100 text-gray-500 flex items-center justify-center text-xs font-bold">2</span>
              <span className="text-gray-500">{t('quickRequest.step2')}</span>
              <span className="text-gray-300 mx-1">→</span>
              <span className="w-6 h-6 rounded-full bg-gray-100 text-gray-500 flex items-center justify-center text-xs font-bold">3</span>
              <span className="text-gray-500">{t('quickRequest.step3')}</span>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {/* Field 1: What do you need? */}
            <div>
              <label className="block text-sm font-semibold text-[#111827] mb-2">
                {t('quickRequest.whatNeeded')}
              </label>
              <Textarea
                value={description}
                onChange={(e) => handleDescriptionChange(e.target.value)}
                placeholder={t('quickRequest.whatPlaceholder')}
                rows={3}
                className="w-full text-lg"
                autoFocus
              />

              {/* Auto-detected categories */}
              {detectedCategories.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs text-gray-500 mb-2">{t('quickRequest.detectedCategory')}</p>
                  <div className="flex flex-wrap gap-2">
                    {detectedCategories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategoryId(cat.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm transition-all ${
                          selectedCategoryId === cat.id
                            ? 'bg-[#6c8aff] text-white'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        <span>{cat.icon}</span>
                        <span>{getCategoryName(cat, language)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {detecting && (
                <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                  <Loader2 size={12} className="animate-spin" />
                  {t('quickRequest.detecting')}
                </p>
              )}
            </div>

            {/* Field 2: Where? */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-[#111827] mb-2">
                  {t('quickRequest.where')}
                </label>
                <select
                  value={country}
                  onChange={(e) => {
                    setCountry(e.target.value);
                    setCity('');
                  }}
                  className="w-full rounded-xl border border-white/60 bg-white/72 backdrop-blur-md text-[#111827] px-3 py-2.5 text-sm focus:ring-2 focus:ring-[#6c8aff]/12 focus:border-[#6c8aff]/45"
                >
                  {SUPPORTED_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>{(c as any)[`label_${language}`] || c.label_en}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#111827] mb-2">
                  {t('quickRequest.city')}
                </label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-xl border border-white/60 bg-white/72 backdrop-blur-md text-[#111827] px-3 py-2.5 text-sm focus:ring-2 focus:ring-[#6c8aff]/12 focus:border-[#6c8aff]/45"
                >
                  <option value="">{t('quickRequest.selectCity')}</option>
                  {cities.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Field 3: When? */}
            <div>
              <label className="block text-sm font-semibold text-[#111827] mb-2">
                {t('quickRequest.when')}
              </label>
              <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setIsUrgent(true)}
                  className={`flex-1 py-3 rounded-xl border-2 text-sm font-medium transition-all ${
                    isUrgent
                      ? 'border-orange-400 bg-orange-400/10 text-orange-400'
                      : 'border-gray-200 hover:border-gray-300 text-gray-500'
                  }`}
                >
                  <span className="block text-lg mb-0.5">🔥</span>
                  {t('quickRequest.urgentNow')}
                </button>
                <button
                  type="button"
                  onClick={() => { setIsUrgent(false); setDeadline(''); }}
                  className={`flex-1 py-3 rounded-xl border-2 text-sm font-medium transition-all ${
                    !isUrgent && !deadline
                      ? 'border-[#6c8aff] bg-[#6c8aff]/5 text-[#6c8aff]'
                      : 'border-gray-200 hover:border-gray-300 text-gray-500'
                  }`}
                >
                  <span className="block text-lg mb-0.5">📅</span>
                  {t('quickRequest.flexible')}
                </button>
                <div className="flex-1">
                  <Input
                    type="date"
                    value={deadline}
                    onChange={(e) => { setDeadline(e.target.value); setIsUrgent(false); }}
                    min={new Date().toISOString().split('T')[0]}
                    className={`h-full text-center ${deadline ? 'border-[#6c8aff]' : ''}`}
                  />
                </div>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div role="alert" className="bg-red-500/10 text-red-400 px-4 py-3 rounded-2xl text-sm flex items-center gap-2 border border-red-500/15">
                <AlertCircle size={16} className="flex-shrink-0" />
                {error}
              </div>
            )}

            {/* Submit button */}
            <Button
              onClick={handleSubmit}
              disabled={submitting || !description.trim()}
              className="w-full py-4 text-lg font-semibold bg-[#6c8aff] hover:bg-[#5b7eff] rounded-xl"
            >
              {submitting ? (
                <span className="flex items-center gap-2">
                  <Loader2 size={20} className="animate-spin" />
                  {t('quickRequest.sending')}
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Send size={20} />
                  {t('quickRequest.send')}
                </span>
              )}
            </Button>
          </div>
        </div>

        {/* Footer links */}
        <div className="text-center mt-6 text-sm text-gray-500">
          <Link href="/requests/new" className="text-[#5b7eff] hover:text-[#6c8aff] transition-colors">
            {t('quickRequest.switchToDetailed')}
          </Link>
        </div>
      </div>
    </div>
  );
}
