'use client';

import { useState, useEffect } from 'react';
import { MapPin, Loader2 } from 'lucide-react';
import { ProviderCard } from '@/components/cards/ProviderCard';
import { Skeleton } from '@/components/ui/skeleton';
import { useGeolocation } from '@/hooks/useGeolocation';
import { useTranslation } from '@/lib/i18n';

interface NearbyProvidersProps {
  limit?: number;
  className?: string;
}

export function NearbyProviders({ limit = 4, className }: NearbyProvidersProps) {
  const { t } = useTranslation();
  const { latitude, longitude, city, loading: geoLoading, detectLocation, hasLocation } = useGeolocation();
  const [providers, setProviders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [attempted, setAttempted] = useState(false);

  useEffect(() => {
    if (!hasLocation || !latitude || !longitude) return;

    async function fetchNearby() {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          lat: latitude!.toString(),
          lng: longitude!.toString(),
          radius: '50',
          limit: limit.toString(),
          sort: 'relevance',
        });

        const res = await fetch(`/api/providers?${params}`);
        if (res.ok) {
          const data = await res.json();
          setProviders(data.data || []);
        }
      } catch (error) {
        console.error('Error fetching nearby providers:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchNearby();
  }, [hasLocation, latitude, longitude, limit]);

  // Don't show section until we have location or user declines
  if (!hasLocation && !attempted) {
    return null;
  }

  if (loading || geoLoading) {
    return (
      <section className="py-20 md:py-28 bg-[#f0f4ff] relative">
        <div className="absolute inset-0 dot-grid-light opacity-50 pointer-events-none" />
        <div className={`relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${className || ''}`}>
          <h2 className="section-title mb-6">{t('home.nearbyProviders.title')}</h2>
          <div className="grid md:grid-cols-2 gap-6">
            {Array.from({ length: Math.min(limit, 4) }).map((_, i) => (
              <Skeleton key={i} className="h-64 rounded-2xl" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (providers.length === 0 || !hasLocation) {
    return null;
  }

  return (
    <section className="py-20 md:py-28 bg-[#f0f4ff] relative">
      <div className="absolute inset-0 dot-grid-light opacity-50 pointer-events-none" />
      <div className={`relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${className || ''}`}>
        <div className="section-header">
          <span className="badge badge-primary mb-4">{t('home.nearbyProviders.badge')}</span>
          <h2 className="section-title">{t('home.nearbyProviders.title')}</h2>
          <p className="section-subtitle">
            {city && <span className="inline-flex items-center gap-1">
              <MapPin size={16} className="text-[#22c55e]" />
              {city}
            </span>}
            {' '}{t('home.nearbyProviders.subtitle')}
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {providers.map((provider: any, index: number) => (
            <div key={provider.id} className="animate-slide-up" style={{ animationDelay: `${index * 100}ms` }}>
              <ProviderCard
                provider={provider}
                showDistance={provider.distance_km != null}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
