'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';

interface RecommendationData {
  viewedCategories: number[];
  viewedProviders: string[];
  userCity: string | null;
}

const STORAGE_KEY = 'nativo_recommendations';
const MAX_HISTORY = 20;

function getStoredData(): RecommendationData {
  if (typeof window === 'undefined') {
    return { viewedCategories: [], viewedProviders: [], userCity: null };
  }

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {
    // Ignore parse errors
  }

  return { viewedCategories: [], viewedProviders: [], userCity: null };
}

function storeData(data: RecommendationData): void {
  if (typeof window === 'undefined') return;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

// Track when user views a provider
export function trackProviderView(providerId: string, categoryId: number): void {
  const data = getStoredData();

  // Add to viewed providers (keep last N)
  if (!data.viewedProviders.includes(providerId)) {
    data.viewedProviders = [providerId, ...data.viewedProviders].slice(0, MAX_HISTORY);
  }

  // Add to viewed categories (keep last N, with recency weight)
  data.viewedCategories = [categoryId, ...data.viewedCategories.filter((c) => c !== categoryId)].slice(
    0,
    MAX_HISTORY
  );

  storeData(data);
}

// Track user's city preference
export function trackUserCity(city: string): void {
  const data = getStoredData();
  data.userCity = city;
  storeData(data);
}

// Get most viewed category IDs (weighted by recency)
export function getTopCategories(limit: number = 3): number[] {
  const data = getStoredData();

  // Count category views with recency weight
  const categoryCounts = new Map<number, number>();
  data.viewedCategories.forEach((categoryId, index) => {
    const weight = 1 / (index + 1); // More recent = higher weight
    categoryCounts.set(categoryId, (categoryCounts.get(categoryId) || 0) + weight);
  });

  // Sort by weighted count
  return Array.from(categoryCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([categoryId]) => categoryId);
}

export function getRecommendationData(): RecommendationData {
  return getStoredData();
}

// Hook to get recommended providers
export function useRecommendedProviders(limit: number = 4) {
  const [providers, setProviders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchRecommendations() {
      const supabase = createClient();
      const data = getStoredData();

      // Get top categories user is interested in
      const topCategories = getTopCategories(3);

      // Build query
      let query = supabase
        .from('providers')
        .select('*, users!providers_user_id_fkey(full_name, avatar_url), categories(slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro)')
        .eq('is_active', true)
        .order('rating', { ascending: false })
        .limit(limit * 2); // Fetch more to filter

      // Filter by user's preferred categories if available
      if (topCategories.length > 0) {
        query = query.in('category_id', topCategories);
      }

      // Prefer user's city if known
      if (data.userCity) {
        query = query.order('city', { ascending: data.userCity ? false : true });
      }

      const { data: fetchedProviders, error } = await query;

      if (error) {
        console.error('Error fetching recommendations:', error);
        setLoading(false);
        return;
      }

      // Filter out already viewed providers and prioritize
      let result = (fetchedProviders || []).filter((p: any) => !data.viewedProviders.includes(p.id));

      // If user has a city preference, boost providers from that city
      if (data.userCity) {
        result.sort((a: any, b: any) => {
          const aInCity = a.city === data.userCity ? 1 : 0;
          const bInCity = b.city === data.userCity ? 1 : 0;
          return bInCity - aInCity;
        });
      }

      setProviders(result.slice(0, limit));
      setLoading(false);
    }

    fetchRecommendations();
  }, [limit]);

  return { providers, loading };
}

// Component to display recommended providers
import { ProviderCard } from '@/components/cards/ProviderCard';
import { Skeleton } from '@/components/ui/skeleton';
import { useTranslation } from '@/lib/i18n';

interface RecommendedProvidersProps {
  title?: string;
  limit?: number;
  className?: string;
}

export function RecommendedProviders({
  title,
  limit = 3,
  className,
}: RecommendedProvidersProps) {
  const { t } = useTranslation();
  const { providers, loading } = useRecommendedProviders(limit);
  const displayTitle = title ?? t('providers.recommended.title');

  if (loading) {
    return (
      <div className={className}>
        <h2 className="text-xl font-semibold text-gray-900 mb-4">{displayTitle}</h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: limit }).map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (providers.length === 0) {
    return null; // Don't show section if no recommendations
  }

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold text-gray-900">{displayTitle}</h2>
        <span className="text-sm text-gray-500">{t('providers.recommended.basedOnViews')}</span>
      </div>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {providers.map((provider: any) => (
          <ProviderCard key={provider.id} provider={provider} />
        ))}
      </div>
    </div>
  );
}
