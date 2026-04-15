'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FileText } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { RequestCard } from '@/components/cards/RequestCard';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/lib/i18n';
import { getCategoryName } from '@/lib/utils';
import { getCitiesForCountry, SUPPORTED_COUNTRIES } from '@/types';
import { Skeleton, ListSkeleton } from '@/components/ui/skeleton';

export default function RequestsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();
  const { t, language } = useTranslation();

  const [requests, setRequests] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const LANG_OPTIONS = [
    { value: '', label: t('requests.list.allLanguages') },
    { value: 'uk', label: 'Українська' },
    { value: 'tr', label: 'Türkçe' },
    { value: 'ar', label: 'العربية' },
    { value: 'pl', label: 'Polski' },
    { value: 'ro', label: 'Română' },
    { value: 'de', label: 'Deutsch' },
    { value: 'en', label: 'English' },
  ];

  const [filters, setFilters] = useState({
    category: searchParams.get('category') || '',
    country: searchParams.get('country') || '',
    city: searchParams.get('city') || '',
    status: searchParams.get('status') || 'open',
    language: searchParams.get('language') || '',
  });

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    loadRequests();
    // Update URL without reload
    const params = new URLSearchParams();
    if (filters.category) params.set('category', filters.category);
    if (filters.country) params.set('country', filters.country);
    if (filters.city) params.set('city', filters.city);
    if (filters.status && filters.status !== 'open') params.set('status', filters.status);
    if (filters.language) params.set('language', filters.language);
    router.replace(`/requests?${params.toString()}`, { scroll: false });
  }, [filters]);

  async function loadCategories() {
    const { data } = await supabase
      .from('categories')
      .select('id, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro')
      .eq('is_active', true)
      .order('sort_order');
    setCategories(data || []);
  }

  async function loadRequests() {
    setLoading(true);

    let query = supabase
      .from('requests')
      .select('id, title, description, city, budget_from, budget_to, status, responses_count, preferred_languages, created_at, users!requests_user_id_fkey(full_name), categories(slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro)')
      .order('created_at', { ascending: false })
      .limit(20);

    if (filters.category) {
      query = query.eq('category_id', parseInt(filters.category));
    }

    if (filters.city) {
      query = query.eq('city', filters.city);
    }

    if (filters.status) {
      query = query.eq('status', filters.status);
    }

    if (filters.language) {
      query = (query as any).contains('preferred_languages', [filters.language]);
    }

    const { data } = await query;
    setRequests(data || []);
    setLoading(false);
  }

  const categoryOptions = [
    { value: '', label: t('requests.list.allCategories') },
    ...categories.map((c) => ({ value: c.id.toString(), label: getCategoryName(c, language) })),
  ];

  const countryOptions = [
    { value: '', label: t('requests.list.allCountries') },
    ...SUPPORTED_COUNTRIES.map((c) => ({
      value: c.code,
      label: (c[`label_${language}` as keyof typeof c] as string) || c.label_en,
    })),
  ];

  const cityOptions = [
    { value: '', label: t('requests.list.allCities') },
    ...getCitiesForCountry(filters.country || 'DE').map((city) => ({ value: city, label: city })),
  ];

  const statusOptions = [
    { value: 'open', label: t('requests.status.open') },
    { value: 'in_progress', label: t('requests.status.in_progress') },
    { value: 'completed', label: t('requests.status.completed') },
  ];

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative border-b border-gray-200 bg-white">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div>
              <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
                <FileText size={16} className="mr-2" />
                {t('requests.list.title')}
              </span>
              <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{t('requests.list.title')}</h1>
              <p className="text-gray-500 mt-2 text-lg">{t('requests.list.found').replace('{count}', requests.length.toString())}</p>
            </div>
            <Link href="/requests/new">
              <button className="px-5 py-2.5 bg-[#6c8aff] text-white text-sm font-medium rounded-xl hover:bg-[#5b7eff] transition-colors shadow-lg shadow-[#6c8aff]/10">
                + {t('requests.list.create')}
              </button>
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Filters */}
        <div className="relative z-10 bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-5 mb-6 shadow-sm">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="w-full md:w-48">
              <Select
                options={categoryOptions}
                value={filters.category}
                onChange={(e) => setFilters({ ...filters, category: e.target.value })}
              />
            </div>
            <div className="w-full md:w-48">
              <Select
                options={countryOptions}
                value={filters.country}
                onChange={(e) => setFilters({ ...filters, country: e.target.value, city: '' })}
              />
            </div>
            <div className="w-full md:w-48">
              <Select
                options={cityOptions}
                value={filters.city}
                onChange={(e) => setFilters({ ...filters, city: e.target.value })}
              />
            </div>
            <div className="w-full md:w-48">
              <Select
                options={statusOptions}
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              />
            </div>
            <div className="w-full md:w-48">
              <Select
                options={LANG_OPTIONS}
                value={filters.language}
                onChange={(e) => setFilters({ ...filters, language: e.target.value })}
              />
            </div>
            {(filters.category || filters.country || filters.city || filters.language || filters.status !== 'open') && (
              <button
                onClick={() => setFilters({ category: '', country: '', city: '', status: 'open', language: '' })}
                className="flex-shrink-0 px-4 py-2 text-sm text-gray-500 hover:text-gray-900 border border-gray-200 rounded-xl hover:border-gray-300 transition-colors whitespace-nowrap"
              >
                {t('common.clearFilters')}
              </button>
            )}
          </div>
        </div>

        {/* Results count */}
        <div className="text-gray-500 text-sm mb-4">
          {loading ? (
            <Skeleton className="h-5 w-40" />
          ) : (
            t('requests.list.found').replace('{count}', requests.length.toString())
          )}
        </div>

        {/* Requests list */}
        {loading ? (
          <ListSkeleton count={6} type="request" />
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {requests.map((request) => (
              <RequestCard key={request.id} request={request} />
            ))}
          </div>
        )}

        {!loading && requests.length === 0 && (
          <div className="text-center py-16">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-white/75 backdrop-blur-xl border border-white/65 flex items-center justify-center shadow-glass">
              <FileText size={32} className="text-gray-500" />
            </div>
            <h3 className="text-lg font-medium text-[#111827] mb-2">
              {t('requests.list.noResults')}
            </h3>
            <p className="text-gray-600 text-sm mb-4">
              {t('requests.list.tryDifferent')}
            </p>
            <Link href="/requests/new">
              <button className="px-5 py-2.5 bg-[#6c8aff] text-white text-sm font-medium rounded-xl hover:bg-[#5b7eff] transition-colors shadow-lg shadow-[#6c8aff]/10">
                {t('requests.list.createFirst')}
              </button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
