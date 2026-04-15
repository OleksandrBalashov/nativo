import { Metadata } from 'next';
import { Map, List } from 'lucide-react';
import { createServerClient } from '@/lib/supabase/server';
import { ProviderMapClient } from './map-client';
import { T } from '@/components/T';

export const metadata: Metadata = {
  title: 'Карта спеціалістів',
  description: 'Знайдіть українських спеціалістів на карті Німеччини',
};

interface PageProps {
  searchParams: Promise<{
    category?: string;
    city?: string;
    search?: string;
    minRating?: string;
    priceFrom?: string;
    priceTo?: string;
    hasGewerbe?: string;
    sortBy?: string;
  }>;
}

export default async function ProvidersMapPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const supabase = await createServerClient();

  // Build query with filters
  let query = supabase
    .from('providers')
    .select('*, users!providers_user_id_fkey(full_name, avatar_url), categories(slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro)')
    .eq('is_active', true);

  // Apply filters
  if (params.category) {
    query = query.eq('category_id', parseInt(params.category));
  }
  if (params.city) {
    query = query.eq('city', params.city);
  }
  if (params.search) {
    // Sanitize search input to prevent SQL injection in .or() clause
    const sanitizedSearch = params.search.replace(/[%_'"\\(),.]/g, '');
    if (sanitizedSearch.length > 0) {
      query = query.or(`title.ilike.%${sanitizedSearch}%,description.ilike.%${sanitizedSearch}%`);
    }
  }
  if (params.minRating) {
    query = query.gte('rating', parseFloat(params.minRating));
  }
  if (params.priceFrom) {
    query = query.gte('price_from', parseFloat(params.priceFrom));
  }
  if (params.priceTo) {
    query = query.lte('price_to', parseFloat(params.priceTo));
  }
  if (params.hasGewerbe === 'true') {
    query = query.eq('has_gewerbe', true);
  }

  // Apply sorting
  const sortBy = params.sortBy || 'rating';
  if (sortBy === 'rating') {
    query = query.order('rating', { ascending: false });
  } else if (sortBy === 'price_asc') {
    query = query.order('price_from', { ascending: true, nullsFirst: false });
  } else if (sortBy === 'price_desc') {
    query = query.order('price_from', { ascending: false, nullsFirst: false });
  } else if (sortBy === 'newest') {
    query = query.order('created_at', { ascending: false });
  } else if (sortBy === 'reviews') {
    query = query.order('reviews_count', { ascending: false });
  }

  query = query.limit(500);

  const { data: providers } = await query;

  // Build list URL with current filters
  const listUrl = (() => {
    const urlParams = new URLSearchParams();
    if (params.category) urlParams.set('category', params.category);
    if (params.city) urlParams.set('city', params.city);
    if (params.search) urlParams.set('search', params.search);
    if (params.minRating) urlParams.set('minRating', params.minRating);
    if (params.priceFrom) urlParams.set('priceFrom', params.priceFrom);
    if (params.priceTo) urlParams.set('priceTo', params.priceTo);
    if (params.hasGewerbe) urlParams.set('hasGewerbe', params.hasGewerbe);
    if (params.sortBy) urlParams.set('sortBy', params.sortBy);
    const queryString = urlParams.toString();
    return queryString ? `/providers?${queryString}` : '/providers';
  })();

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <div className="flex items-center justify-between">
            <div>
              <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
                <Map size={16} className="mr-2" />
                <T k="map.title" />
              </span>
              <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight"><T k="map.title" /></h1>
              <p className="text-gray-500 mt-2 text-lg">
                {providers?.length || 0} <T k="map.totalOnMap" />
              </p>
            </div>
            <a
              href={listUrl}
              className="flex items-center gap-2 px-4 py-2.5 text-sm border border-white/60 rounded-xl text-gray-500 hover:bg-white/60 hover:border-white/80 transition-all duration-300"
            >
              <List size={16} />
              <T k="map.listView" />
            </a>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <ProviderMapClient providers={providers || []} />
      </div>
    </div>
  );
}
