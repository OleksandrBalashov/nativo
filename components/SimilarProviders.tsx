'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Avatar } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { useTranslation } from '@/lib/i18n';
import { MapPin, Star } from 'lucide-react';

interface SimilarProvidersProps {
  providerId: string;
  categoryId: number;
  city: string;
  limit?: number;
  className?: string;
}

export function SimilarProviders({
  providerId,
  categoryId,
  city,
  limit = 3,
  className,
}: SimilarProvidersProps) {
  const { t } = useTranslation();
  const [providers, setProviders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchSimilar() {
      const supabase = createClient();

      const { data } = await supabase
        .from('providers')
        .select('id, title, city, rating, reviews_count, price_from, price_to, price_unit, users!providers_user_id_fkey(full_name, avatar_url), categories(slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro)')
        .eq('is_active', true)
        .eq('category_id', categoryId)
        .neq('id', providerId)
        .order('rating', { ascending: false })
        .limit(limit * 2);

      if (data) {
        const sorted = data.sort((a: any, b: any) => {
          const aInCity = a.city === city ? 1 : 0;
          const bInCity = b.city === city ? 1 : 0;
          if (aInCity !== bInCity) return bInCity - aInCity;
          return (b.rating || 0) - (a.rating || 0);
        });
        setProviders(sorted.slice(0, limit));
      }

      setLoading(false);
    }

    fetchSimilar();
  }, [providerId, categoryId, city, limit]);

  if (loading) {
    return (
      <div className={`bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-5 ${className || ''}`}>
        <h3 className="text-base font-semibold text-[#111827] mb-4">{t('providers.similar.title')}</h3>
        <div className="space-y-3">
          {Array.from({ length: Math.min(limit, 3) }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (providers.length === 0) return null;

  return (
    <div className={`bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-5 ${className || ''}`}>
      <h3 className="text-base font-semibold text-[#111827] mb-4">{t('providers.similar.title')}</h3>
      <div className="space-y-3">
        {providers.map((p: any) => (
          <Link
            key={p.id}
            href={`/providers/${p.id}`}
            className="flex items-center gap-3 p-3 rounded-xl hover:bg-[#f8fafc] transition-colors group"
          >
            <Avatar
              src={p.users?.avatar_url}
              name={p.users?.full_name || ''}
              size="md"
              className="flex-shrink-0"
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 group-hover:text-[#5b7eff] transition-colors truncate">
                {p.users?.full_name || t('providers.card.defaultName')}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <Star size={12} className="text-amber-400 fill-amber-400 flex-shrink-0" />
                <span className="text-xs font-medium text-gray-700">{(p.rating || 0).toFixed(1)}</span>
                <span className="text-xs text-gray-400">({p.reviews_count || 0})</span>
              </div>
              <div className="flex items-center gap-1 mt-0.5">
                <MapPin size={11} className="text-gray-400 flex-shrink-0" />
                <span className="text-xs text-gray-500 truncate">{p.city}</span>
              </div>
            </div>
            {p.price_from != null && (
              <div className="text-right flex-shrink-0">
                <p className="text-sm font-semibold text-gray-900">
                  {p.price_from}€
                </p>
                {p.price_unit === 'hour' && (
                  <p className="text-[10px] text-gray-400">{t('providers.card.perHour')}</p>
                )}
              </div>
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}
