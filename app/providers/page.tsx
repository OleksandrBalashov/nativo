'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Map, Search, ChevronDown, TrendingUp, Sparkles, MapPin } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { ProviderCard } from '@/components/cards/ProviderCard';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { LocationSearch } from '@/components/LocationSearch';
import { fuzzyMatch, getCategoryName, buildCategoryOptions } from '@/lib/utils';
import { SUPPORTED_COUNTRIES, SERVICE_LANGUAGES, getCitiesForCountry, CITIES_BY_COUNTRY } from '@/types';
import { useTranslation } from '@/lib/i18n';
import { Skeleton, ListSkeleton } from '@/components/ui/skeleton';

// Haversine distance calculation (client-side fallback)
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

// City coordinates fallback for providers without lat/lng
const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  'Berlin': { lat: 52.5200, lng: 13.4050 },
  'Hamburg': { lat: 53.5511, lng: 9.9937 },
  'München': { lat: 48.1351, lng: 11.5820 },
  'Munich': { lat: 48.1351, lng: 11.5820 },
  'Köln': { lat: 50.9375, lng: 6.9603 },
  'Cologne': { lat: 50.9375, lng: 6.9603 },
  'Frankfurt': { lat: 50.1109, lng: 8.6821 },
  'Stuttgart': { lat: 48.7758, lng: 9.1829 },
  'Düsseldorf': { lat: 51.2277, lng: 6.7735 },
  'Leipzig': { lat: 51.3397, lng: 12.3731 },
  'Dortmund': { lat: 51.5136, lng: 7.4653 },
  'Essen': { lat: 51.4556, lng: 7.0116 },
  'Bremen': { lat: 53.0793, lng: 8.8017 },
  'Dresden': { lat: 51.0504, lng: 13.7373 },
  'Hannover': { lat: 52.3759, lng: 9.7320 },
  'Hanover': { lat: 52.3759, lng: 9.7320 },
  'Nürnberg': { lat: 49.4521, lng: 11.0767 },
  'Nuremberg': { lat: 49.4521, lng: 11.0767 },
  'Duisburg': { lat: 51.4344, lng: 6.7624 },
  'Bochum': { lat: 51.4818, lng: 7.2162 },
  'Wuppertal': { lat: 51.2562, lng: 7.1508 },
  'Bielefeld': { lat: 52.0302, lng: 8.5325 },
  'Bonn': { lat: 50.7374, lng: 7.0982 },
  'Münster': { lat: 51.9607, lng: 7.6261 },
  'Karlsruhe': { lat: 49.0069, lng: 8.4037 },
  'Mannheim': { lat: 49.4875, lng: 8.4660 },
  'Augsburg': { lat: 48.3706, lng: 10.8978 },
  'Wiesbaden': { lat: 50.0826, lng: 8.2400 },
  'Aachen': { lat: 50.7753, lng: 6.0839 },
  'Braunschweig': { lat: 52.2689, lng: 10.5268 },
  'Kiel': { lat: 54.3233, lng: 10.1228 },
  'Chemnitz': { lat: 50.8278, lng: 12.9214 },
  'Freiburg': { lat: 47.9990, lng: 7.8421 },
  'Mainz': { lat: 49.9929, lng: 8.2473 },
  'Regensburg': { lat: 49.0134, lng: 12.1016 },
  'Rostock': { lat: 54.0924, lng: 12.0991 },
  'Potsdam': { lat: 52.3906, lng: 13.0645 },
  'Saarbrücken': { lat: 49.2402, lng: 6.9969 },
  // Poland
  'Warszawa': { lat: 52.2297, lng: 21.0122 },
  'Kraków': { lat: 50.0647, lng: 19.9450 },
  'Wrocław': { lat: 51.1079, lng: 17.0385 },
  'Łódź': { lat: 51.7592, lng: 19.4560 },
  'Poznań': { lat: 52.4064, lng: 16.9252 },
  'Gdańsk': { lat: 54.3520, lng: 18.6466 },
  'Szczecin': { lat: 53.4285, lng: 14.5528 },
  'Katowice': { lat: 50.2649, lng: 19.0238 },
  'Lublin': { lat: 51.2465, lng: 22.5684 },
  'Białystok': { lat: 53.1325, lng: 23.1688 },
  // Czech Republic
  'Praha': { lat: 50.0755, lng: 14.4378 },
  'Brno': { lat: 49.1951, lng: 16.6068 },
  'Ostrava': { lat: 49.8209, lng: 18.2625 },
  'Plzeň': { lat: 49.7384, lng: 13.3736 },
  'Liberec': { lat: 50.7663, lng: 15.0543 },
  'Olomouc': { lat: 49.5938, lng: 17.2509 },
  'České Budějovice': { lat: 48.9745, lng: 14.4747 },
  'Hradec Králové': { lat: 50.2093, lng: 15.8327 },
  // Austria
  'Wien': { lat: 48.2082, lng: 16.3738 },
  'Graz': { lat: 47.0707, lng: 15.4395 },
  'Linz': { lat: 48.3069, lng: 14.2858 },
  'Salzburg': { lat: 47.8095, lng: 13.0550 },
  'Innsbruck': { lat: 47.2692, lng: 11.4041 },
  'Klagenfurt': { lat: 46.6247, lng: 14.3050 },
  // Netherlands
  'Amsterdam': { lat: 52.3676, lng: 4.9041 },
  'Rotterdam': { lat: 51.9244, lng: 4.4777 },
  'Den Haag': { lat: 52.0705, lng: 4.3007 },
  'Utrecht': { lat: 52.0907, lng: 5.1214 },
  'Eindhoven': { lat: 51.4416, lng: 5.4697 },
  'Groningen': { lat: 53.2194, lng: 6.5665 },
  'Tilburg': { lat: 51.5555, lng: 5.0913 },
  'Almere': { lat: 52.3508, lng: 5.2647 },
  'Breda': { lat: 51.5719, lng: 4.7683 },
  'Nijmegen': { lat: 51.8126, lng: 5.8372 },
};

function getProviderCoords(p: any): { lat: number; lng: number } | null {
  if (p.latitude && p.longitude) return { lat: p.latitude, lng: p.longitude };
  if (p.city) return CITY_COORDS[p.city] || null;
  return null;
}

export default function ProvidersPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();
  const { t, language } = useTranslation();

  const FILTERS_STORAGE_KEY = 'providers-filters';

  const [providers, setProviders] = useState<any[]>([]);
  const [filteredProviders, setFilteredProviders] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number; address: string } | null>(null);
  const [searchRadius, setSearchRadius] = useState(25);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [widerRadiusInfo, setWiderRadiusInfo] = useState<{ count: number; radius: number } | null>(null);

  const [mounted, setMounted] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(true);
  const [filters, setFilters] = useState(() => {
    const defaultFilters = {
      search: '',
      category: '',
      country: '',
      city: '',
      language: '',
      minRating: '',
      priceFrom: '',
      priceTo: '',
      hasGewerbe: false,
      verifiedOnly: false,
      sortBy: 'rating',
    };

    // Priority 1: URL params (for shared/bookmarked links)
    if (searchParams.toString()) {
      return {
        search: searchParams.get('search') || '',
        category: searchParams.get('category') || '',
        country: searchParams.get('country') || '',
        city: searchParams.get('city') || '',
        language: searchParams.get('language') || '',
        minRating: searchParams.get('minRating') || '',
        priceFrom: searchParams.get('priceFrom') || '',
        priceTo: searchParams.get('priceTo') || '',
        hasGewerbe: searchParams.get('hasGewerbe') === 'true',
        verifiedOnly: searchParams.get('verified') === 'true',
        sortBy: searchParams.get('sortBy') || (searchParams.get('search') ? 'relevance' : 'rating'),
      };
    }

    return defaultFilters;
  });

  useEffect(() => {
    setMounted(true);
    try {
      if (!sessionStorage.getItem('providers-dev-banner-dismissed')) {
        setBannerDismissed(false);
      }
    } catch {}
    loadCategories();
    loadProviders();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) setCurrentUserId(user.id);
    });

    // Restore from sessionStorage only on client after mount (if no URL params)
    if (!searchParams.toString()) {
      try {
        const saved = sessionStorage.getItem(FILTERS_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.filters) {
            setFilters(prev => ({ ...prev, ...parsed.filters }));
          }
          if (parsed.userLocation) {
            setUserLocation(parsed.userLocation);
          }
          if (parsed.searchRadius) {
            setSearchRadius(parsed.searchRadius);
          }
        }
      } catch {}
    }
  }, []);

  useEffect(() => {
    applyFilters();
    // Persist to sessionStorage for back navigation
    try {
      sessionStorage.setItem(FILTERS_STORAGE_KEY, JSON.stringify({
        filters,
        userLocation,
        searchRadius,
      }));
    } catch {}
    // Update URL without reload
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    if (filters.language) params.set('language', filters.language);
    if (filters.category) params.set('category', filters.category);
    if (filters.country) params.set('country', filters.country);
    if (filters.city) params.set('city', filters.city);
    if (filters.minRating) params.set('minRating', filters.minRating);
    if (filters.priceFrom) params.set('priceFrom', filters.priceFrom);
    if (filters.priceTo) params.set('priceTo', filters.priceTo);
    if (filters.hasGewerbe) params.set('hasGewerbe', 'true');
    if (filters.verifiedOnly) params.set('verified', 'true');
    if (filters.sortBy !== 'rating') params.set('sortBy', filters.sortBy);
    router.replace(`/providers?${params.toString()}`, { scroll: false });
  }, [filters, providers, userLocation, searchRadius]);

  async function loadCategories() {
    const { data } = await supabase
      .from('categories')
      .select('id, slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro')
      .eq('is_active', true)
      .order('sort_order');
    setCategories(data || []);
  }

  async function loadProviders() {
    setLoading(true);

    const { data, error } = await supabase
      .from('providers')
      .select('*, users!providers_user_id_fkey(full_name, avatar_url), categories(slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro)')
      .eq('is_active', true)
      .order('rating', { ascending: false });

    if (error) {
      console.error('Error loading providers:', error);
    }

    setProviders(data || []);
    setLoading(false);
  }

  function applyFilters() {
    let result = [...providers];

    // Apply all non-location filters first so wider-radius check respects them too
    if (filters.category) {
      result = result.filter((p) => p.category_id?.toString() === filters.category);
    }
    if (filters.country) {
      result = result.filter((p) => (p.country || 'DE') === filters.country);
    }
    if (filters.city) {
      result = result.filter((p) => p.city === filters.city);
    }
    if (filters.language) {
      result = result.filter((p) => (p.languages_spoken || []).includes(filters.language));
    }
    if (filters.minRating) {
      const minRating = parseFloat(filters.minRating);
      result = result.filter((p) => (p.rating || 0) >= minRating);
    }
    if (filters.priceFrom || filters.priceTo) {
      const priceFrom = filters.priceFrom ? parseFloat(filters.priceFrom) : 0;
      const priceTo = filters.priceTo ? parseFloat(filters.priceTo) : Infinity;
      result = result.filter((p) => {
        const pFrom = p.price_from ?? 0;
        const pTo = p.price_to ?? pFrom;
        return pFrom <= priceTo && pTo >= priceFrom;
      });
    }
    if (filters.hasGewerbe) {
      result = result.filter((p) => p.has_gewerbe === true);
    }
    if (filters.verifiedOnly) {
      result = result.filter((p) => p.is_verified === true);
    }
    if (filters.search) {
      result = result.filter((p) => {
        const searchText = [
          p.title,
          p.description,
          p.users?.full_name,
          getCategoryName(p.categories, language),
          p.city,
          ...(Array.isArray(p.skills) ? p.skills : []),
        ].filter(Boolean).join(' ');
        return fuzzyMatch(searchText, filters.search);
      });
    }

    // Location-based filter — annotate distances, then apply narrow + wide radius
    if (userLocation) {
      // Annotate all candidates with their distance
      result.forEach((p) => {
        const coords = getProviderCoords(p);
        if (coords) {
          (p as any).distance = calculateDistance(userLocation.lat, userLocation.lng, coords.lat, coords.lng);
        }
      });

      const widerRadius = searchRadius + 50;
      const inWider = result.filter((p) => (p as any).distance !== undefined && (p as any).distance <= widerRadius);
      const inNarrow = result.filter((p) => (p as any).distance !== undefined && (p as any).distance <= searchRadius);

      const additionalCount = inWider.length - inNarrow.length;
      setWiderRadiusInfo(additionalCount > 0 ? { count: additionalCount, radius: widerRadius } : null);

      result = inNarrow;
      result.sort((a, b) => ((a as any).distance || 0) - ((b as any).distance || 0));
    } else {
      setWiderRadiusInfo(null);

      // Sorting (only when no location-based search)
      result.sort((a, b) => {
        const aPromoted = (a as any).is_promoted ? 1 : 0;
        const bPromoted = (b as any).is_promoted ? 1 : 0;
        if (aPromoted !== bPromoted) return bPromoted - aPromoted;

        switch (filters.sortBy) {
          case 'relevance': {
            const planBoostA = (a as any).subscription_plan === 'business' ? 3 : (a as any).subscription_plan === 'pro' ? 1 : 0;
            const planBoostB = (b as any).subscription_plan === 'business' ? 3 : (b as any).subscription_plan === 'pro' ? 1 : 0;
            const scoreA = (a.rating || 0) * 2 + Math.min(a.reviews_count || 0, 10) * 0.3 + (a.language_match ? 5 : 0) + planBoostA;
            const scoreB = (b.rating || 0) * 2 + Math.min(b.reviews_count || 0, 10) * 0.3 + (b.language_match ? 5 : 0) + planBoostB;
            return scoreB - scoreA;
          }
          case 'rating':
            return (b.rating || 0) - (a.rating || 0);
          case 'recently_active':
            return new Date(b.last_activity_at || b.updated_at || b.created_at).getTime() -
              new Date(a.last_activity_at || a.updated_at || a.created_at).getTime();
          case 'price_asc':
            return (a.price_from || 0) - (b.price_from || 0);
          case 'price_desc':
            return (b.price_from || 0) - (a.price_from || 0);
          case 'newest':
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
          case 'reviews':
            return (b.reviews_count || 0) - (a.reviews_count || 0);
          default:
            return 0;
        }
      });
    }

    setFilteredProviders(result);
  }

  const categoryOptions = buildCategoryOptions(categories, language, {
    includeEmpty: true,
    emptyLabel: t('providers.list.allCategories'),
  });

  const countryOptions = [
    { value: '', label: t('providers.list.allCountries') || 'All countries' },
    ...SUPPORTED_COUNTRIES.filter((c) => CITIES_BY_COUNTRY[c.code]).map((c) => ({
      value: c.code,
      label: c[`label_${language}` as keyof typeof c] as string || c.label_en,
    })),
  ];

  const cityOptions = [
    { value: '', label: t('providers.list.allCities') },
    ...(filters.country
      ? getCitiesForCountry(filters.country)
      : Object.values(CITIES_BY_COUNTRY).flat().sort()
    ).map((city) => ({ value: city, label: city })),
  ];

  const languageOptions = [
    { value: '', label: t('providers.list.allLanguages') },
    ...SERVICE_LANGUAGES.filter((lang) => lang.code !== 'ru').map((lang) => ({
      value: lang.code,
      label: lang[`label_${language}` as keyof typeof lang] || lang.label_en,
    })),
  ];

  const ratingOptions = [
    { value: '', label: t('providers.list.anyRating') },
    { value: '4.5', label: `4.5 ${t('providers.list.ratingAbove')}` },
    { value: '4', label: `4.0 ${t('providers.list.ratingAbove')}` },
    { value: '3.5', label: `3.5 ${t('providers.list.ratingAbove')}` },
    { value: '3', label: `3.0 ${t('providers.list.ratingAbove')}` },
  ];

  const sortOptions = [
    { value: 'relevance', label: t('providers.list.sortRelevance') },
    { value: 'rating', label: t('providers.list.sort.rating') },
    { value: 'recently_active', label: t('providers.list.sortRecentlyActive') },
    { value: 'price_asc', label: t('providers.list.sort.priceAsc') },
    { value: 'price_desc', label: t('providers.list.sort.priceDesc') },
    { value: 'newest', label: t('providers.list.sort.newest') },
    { value: 'reviews', label: t('providers.list.sortReviews') },
  ];

  function clearFilters() {
    setFilters({
      search: '',
      category: '',
      country: '',
      city: '',
      language: '',
      minRating: '',
      priceFrom: '',
      priceTo: '',
      hasGewerbe: false,
      verifiedOnly: false,
      sortBy: 'rating',
    });
    setUserLocation(null);
    setSearchRadius(25);
    try { sessionStorage.removeItem(FILTERS_STORAGE_KEY); } catch {}
  }

  const hasAdvancedFilters = filters.minRating || filters.priceFrom || filters.priceTo || filters.hasGewerbe || filters.verifiedOnly || userLocation;
  const hasAnyFilters = hasAdvancedFilters || filters.search || filters.language || filters.category || filters.country || filters.city || filters.sortBy !== 'rating';

  // Popular categories: top categories by provider count (computed from loaded data)
  const popularCategories = useMemo(() => {
    const catCounts: Record<string, { id: string; name: string; count: number }> = {};
    providers.forEach((p) => {
      if (p.category_id && p.categories) {
        const cId = p.category_id.toString();
        if (catCounts[cId]) {
          catCounts[cId].count++;
        } else {
          catCounts[cId] = {
            id: cId,
            name: getCategoryName(p.categories, language),
            count: 1,
          };
        }
      }
    });
    return Object.values(catCounts)
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [providers, language]);

  // JSON-LD structured data for the providers listing page
  const jsonLd = useMemo(() => ({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: t('providers.list.title'),
    description: t('providers.list.subtitle') || t('home.topProviders.subtitle'),
    numberOfItems: filteredProviders.length,
    itemListElement: filteredProviders.slice(0, 10).map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': 'Service',
        name: p.title || getCategoryName(p.categories, language),
        provider: {
          '@type': 'LocalBusiness',
          name: p.users?.full_name || t('providers.card.defaultName'),
          ...(p.city && { address: { '@type': 'PostalAddress', addressLocality: p.city } }),
        },
        ...(p.rating && {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: p.rating,
            reviewCount: p.reviews_count || 0,
            bestRating: 5,
          },
        }),
        ...(p.price_from && {
          offers: {
            '@type': 'Offer',
            priceCurrency: 'EUR',
            price: p.price_from,
          },
        }),
      },
    })),
  }), [filteredProviders, language, t]);

  // Build map URL with current filters
  const mapUrl = (() => {
    const params = new URLSearchParams();
    if (filters.language) params.set('language', filters.language);
    if (filters.category) params.set('category', filters.category);
    if (filters.country) params.set('country', filters.country);
    if (filters.city) params.set('city', filters.city);
    if (filters.search) params.set('search', filters.search);
    if (filters.minRating) params.set('minRating', filters.minRating);
    if (filters.priceFrom) params.set('priceFrom', filters.priceFrom);
    if (filters.priceTo) params.set('priceTo', filters.priceTo);
    if (filters.hasGewerbe) params.set('hasGewerbe', 'true');
    if (filters.verifiedOnly) params.set('verified', 'true');
    if (filters.sortBy && filters.sortBy !== 'rating') params.set('sortBy', filters.sortBy);
    const query = params.toString();
    return query ? `/providers/map?${query}` : '/providers/map';
  })();

  return (
    <div className="min-h-screen ">
      {/* JSON-LD Structured Data for SEO */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Hero header */}
      <header className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            {t('nav.providers')}
          </span>
          <div className="flex items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{t('providers.list.title')}</h1>
              <p className="text-gray-500 mt-2 text-lg">{t('providers.list.subtitle') || t('home.topProviders.subtitle')}</p>
            </div>
            {mounted && (
              <a
                href={mapUrl}
                className="flex items-center gap-2 px-5 py-2.5 bg-white text-gray-500 text-sm font-medium rounded-2xl border border-gray-200 hover:border-gray-300 hover:text-gray-900 transition-all duration-300 shrink-0"
              >
                <Map size={20} />
                <span className="hidden sm:inline">{t('providers.list.map')}</span>
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Development banner */}
        {!bannerDismissed && (
          <div className="mb-6 relative flex items-start gap-3 p-4 rounded-2xl bg-[#6c8aff]/5 border border-[#6c8aff]/15">
            <span className="text-lg mt-0.5">🚧</span>
            <div className="flex-1">
              <p className="text-sm text-[#111827] font-medium">{t('providers.devBanner.title')}</p>
              <p className="text-xs text-gray-500 mt-0.5">{t('providers.devBanner.subtitle')}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setBannerDismissed(true);
                try { sessionStorage.setItem('providers-dev-banner-dismissed', 'true'); } catch {}
              }}
              className="text-gray-400 hover:text-gray-600 text-lg leading-none px-1"
              aria-label="Dismiss"
            >
              &times;
            </button>
          </div>
        )}

        {/* Filters */}
        <nav aria-label={t('common.filter')} className="relative z-10 bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-5 mb-6 shadow-sm">
          {/* Location search - radius based */}
          <div className="mb-4 pb-4 border-b border-gray-100">
            <label className="block text-sm font-medium text-gray-600 mb-2">
              {t('providers.list.searchNearby')}
            </label>
            <LocationSearch
              onLocationSelect={setUserLocation}
              radius={searchRadius}
              onRadiusChange={setSearchRadius}
            />
          </div>

          {/* Main filters row */}
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1">
              <Input
                placeholder={t('providers.list.searchKeyword')}
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                icon={<Search size={20} />}
                aria-label={t('providers.list.searchKeyword')}
              />
            </div>
            <div className="w-full md:w-48">
              <Select
                options={languageOptions}
                value={filters.language}
                onChange={(e) => setFilters({ ...filters, language: e.target.value })}
              />
            </div>
            <div className="w-full md:w-48">
              <Select
                options={categoryOptions}
                value={filters.category}
                onChange={(e) => setFilters({ ...filters, category: e.target.value })}
              />
            </div>
            <div className="w-full md:w-40">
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
                options={sortOptions}
                value={filters.sortBy}
                onChange={(e) => setFilters({ ...filters, sortBy: e.target.value })}
              />
            </div>
          </div>

          {/* Advanced filters toggle */}
          <div className="mt-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="text-sm text-[#5b7eff] hover:text-[#6c8aff] flex items-center gap-1 transition-colors"
            >
              <ChevronDown size={16} className={`transition-transform ${showAdvanced ? 'rotate-180' : ''}`} />
              {showAdvanced ? t('providers.list.hideFilters') : t('providers.list.advancedFilters')}
              {hasAdvancedFilters && <span className="ml-1 w-2 h-2 bg-[#6c8aff] rounded-full"></span>}
            </button>

            {hasAnyFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-sm text-gray-500 hover:text-[#111827] transition-colors"
              >
                {t('providers.list.clearFilters')}
              </button>
            )}
          </div>

          {/* Advanced filters */}
          {showAdvanced && (
            <div className="mt-4 pt-4 border-t border-gray-100">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">{t('providers.list.filters.rating')}</label>
                  <Select
                    options={ratingOptions}
                    value={filters.minRating}
                    onChange={(e) => setFilters({ ...filters, minRating: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">{t('providers.list.priceFrom')}</label>
                  <Input
                    type="number"
                    placeholder="0"
                    value={filters.priceFrom}
                    onChange={(e) => setFilters({ ...filters, priceFrom: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">{t('providers.list.priceTo')}</label>
                  <Input
                    type="number"
                    placeholder="1000"
                    value={filters.priceTo}
                    onChange={(e) => setFilters({ ...filters, priceTo: e.target.value })}
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="flex items-center gap-2 cursor-pointer p-2 rounded-xl hover:bg-gray-50 transition-colors">
                    <input
                      type="checkbox"
                      checked={filters.hasGewerbe}
                      onChange={(e) => setFilters({ ...filters, hasGewerbe: e.target.checked })}
                      className="w-4 h-4 text-[#6c8aff] rounded border-gray-200 bg-white focus:ring-[#6c8aff]"
                    />
                    <span className="text-sm text-[#111827]">{t('providers.list.onlyGewerbe')}</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer p-2 rounded-xl hover:bg-gray-50 transition-colors">
                    <input
                      type="checkbox"
                      checked={filters.verifiedOnly}
                      onChange={(e) => setFilters({ ...filters, verifiedOnly: e.target.checked })}
                      className="w-4 h-4 text-[#22c55e] rounded border-gray-200 bg-white focus:ring-[#22c55e]"
                    />
                    <span className="text-sm text-[#22c55e] font-medium">{t('providers.list.verifiedOnly')}</span>
                  </label>
                </div>
              </div>
            </div>
          )}
        </nav>

        {/* Active filter pills */}
        {hasAnyFilters && (
          <div className="flex flex-wrap gap-2 mb-4">
            {filters.search && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15 rounded-xl">
                {filters.search}
                <button onClick={() => setFilters({ ...filters, search: '' })} className="hover:text-gray-900">&times;</button>
              </span>
            )}
            {filters.category && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15 rounded-xl">
                {categoryOptions.find(o => o.value === filters.category)?.label}
                <button onClick={() => setFilters({ ...filters, category: '' })} className="hover:text-gray-900">&times;</button>
              </span>
            )}
            {filters.country && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15 rounded-xl">
                {countryOptions.find(o => o.value === filters.country)?.label}
                <button onClick={() => setFilters({ ...filters, country: '', city: '' })} className="hover:text-gray-900">&times;</button>
              </span>
            )}
            {filters.city && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15 rounded-xl">
                {filters.city}
                <button onClick={() => setFilters({ ...filters, city: '' })} className="hover:text-gray-900">&times;</button>
              </span>
            )}
            {filters.language && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15 rounded-xl">
                {languageOptions.find(o => o.value === filters.language)?.label}
                <button onClick={() => setFilters({ ...filters, language: '' })} className="hover:text-gray-900">&times;</button>
              </span>
            )}
          </div>
        )}

        {/* Popular category quick-filters */}
        {!loading && !filters.category && popularCategories.length > 0 && (
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp size={14} className="text-gray-400" />
              <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">{t('providers.list.popularCategories')}</span>
            </div>
            <div className="flex flex-wrap gap-2" role="list" aria-label={t('providers.list.popularCategories')}>
              {popularCategories.map((cat) => (
                <button
                  key={cat.id}
                  role="listitem"
                  onClick={() => setFilters({ ...filters, category: cat.id })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm bg-white/65 backdrop-blur-md border border-white/60 text-gray-600 rounded-xl hover:border-[#6c8aff]/40 hover:text-[#5b7eff] hover:bg-[#6c8aff]/5 transition-all duration-200"
                >
                  {cat.name}
                  <span className="text-xs text-gray-400">({cat.count})</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Results count */}
        <div className="text-gray-500 text-sm mb-4" role="status" aria-live="polite">
          {loading ? (
            <Skeleton className="h-5 w-40" />
          ) : (
            userLocation
              ? t('providers.list.foundInRadius').replace('{count}', filteredProviders.length.toString()).replace('{radius}', searchRadius.toString())
              : t('providers.list.found').replace('{count}', filteredProviders.length.toString())
          )}
        </div>

        {/* Wider radius hint */}
        {!loading && userLocation && widerRadiusInfo && (
          <div className="mb-4 flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#6c8aff]/5 border border-[#6c8aff]/15 text-sm">
            <div className="flex items-center gap-2 text-gray-600">
              <MapPin size={15} className="text-[#6c8aff] flex-shrink-0" />
              <span>
                {t('location.widerRadiusHint')
                  .replace('{count}', widerRadiusInfo.count.toString())
                  .replace('{radius}', widerRadiusInfo.radius.toString())}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSearchRadius(widerRadiusInfo.radius)}
              className="shrink-0 text-[#5b7eff] font-medium hover:text-[#6c8aff] transition-colors whitespace-nowrap"
            >
              {t('location.expandRadius').replace('{radius}', widerRadiusInfo.radius.toString())}
            </button>
          </div>
        )}

        {/* Providers list */}
        {loading ? (
          <ListSkeleton count={6} type="provider" />
        ) : (
          <section aria-label={t('providers.list.title')} className="grid sm:grid-cols-2 gap-4">
            {filteredProviders.map((provider) => (
              <ProviderCard key={provider.id} provider={provider} currentUserId={currentUserId} />
            ))}
          </section>
        )}

        {!loading && filteredProviders.length === 0 && (
          <div className="text-center py-16" role="status">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-white/75 backdrop-blur-xl border border-white/65 flex items-center justify-center shadow-glass">
              <Search size={32} className="text-gray-500" />
            </div>
            <h3 className="text-lg font-medium text-[#111827] mb-2">
              {t('providers.list.noResults')}
            </h3>
            <p className="text-gray-600 text-sm mb-6">
              {t('providers.list.tryDifferent')}
            </p>
            {/* Suggest popular categories in empty state */}
            {popularCategories.length > 0 && (
              <div>
                <p className="text-sm text-gray-400 mb-3">{t('providers.list.browseCategories')}</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {popularCategories.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => { clearFilters(); setFilters(prev => ({ ...prev, category: cat.id })); }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm bg-white/65 backdrop-blur-md border border-white/60 text-gray-600 rounded-xl hover:border-[#6c8aff]/40 hover:text-[#5b7eff] transition-all"
                    >
                      <Sparkles size={14} className="text-[#6c8aff]" />
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
