'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ProviderCard } from '@/components/cards/ProviderCard';
import { Skeleton } from '@/components/ui/skeleton';
import { useGeolocation } from '@/hooks/useGeolocation';
import { useTranslation } from '@/lib/i18n';

interface PopularInCityProps {
  limit?: number;
  className?: string;
}

export function PopularInCity({ limit = 4, className }: PopularInCityProps) {
  const { t } = useTranslation();
  const { city, hasLocation } = useGeolocation();
  const [providers, setProviders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [displayCity, setDisplayCity] = useState<string | null>(null);

  useEffect(() => {
    if (!hasLocation || !city) return;

    setDisplayCity(city);
    setLoading(true);

    async function fetchPopular() {
      const supabase = createClient();

      const { data } = await supabase
        .from('providers')
        .select('*, users!providers_user_id_fkey(full_name, avatar_url), categories(slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro)')
        .eq('is_active', true)
        .eq('city', city as string)
        .order('rating', { ascending: false })
        .order('reviews_count', { ascending: false })
        .limit(limit);

      setProviders(data || []);
      setLoading(false);
    }

    fetchPopular();
  }, [hasLocation, city, limit]);

  if (!hasLocation || !city) return null;

  if (loading) {
    return (
      <div className={className}>
        <div className="section-header">
          <h2 className="section-title">{t('home.popularInCity.title', { city: displayCity || '' })}</h2>
        </div>
        <div className="grid md:grid-cols-2 gap-6">
          {Array.from({ length: Math.min(limit, 4) }).map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (providers.length === 0) return null;

  return (
    <div className={className}>
      <div className="section-header">
        <span className="badge badge-primary mb-4">{t('home.popularInCity.badge')}</span>
        <h2 className="section-title">{t('home.popularInCity.title', { city: displayCity || '' })}</h2>
        <p className="section-subtitle">{t('home.popularInCity.subtitle')}</p>
      </div>
      <div className="grid md:grid-cols-2 gap-6">
        {providers.map((provider: any, index: number) => (
          <div key={provider.id} className="animate-slide-up" style={{ animationDelay: `${index * 100}ms` }}>
            <ProviderCard provider={provider} />
          </div>
        ))}
      </div>
    </div>
  );
}
