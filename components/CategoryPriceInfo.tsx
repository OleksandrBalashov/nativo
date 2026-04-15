'use client';

import { useState, useEffect } from 'react';
import { CircleDollarSign } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { getCategoryName } from '@/lib/utils';

interface PriceData {
  category_id: number;
  category: {
    slug: string;
    name_uk: string;
    name_ru?: string;
    name_de?: string;
    name_en?: string;
    icon: string;
  };
  provider_count: number;
  avg_price_from: number | null;
  avg_price_to: number | null;
  min_price: number | null;
  max_price: number | null;
}

interface CategoryPriceInfoProps {
  categorySlug?: string;
  city?: string;
  className?: string;
}

export function CategoryPriceInfo({ categorySlug, city, className }: CategoryPriceInfoProps) {
  const { t, language } = useTranslation();
  const [prices, setPrices] = useState<PriceData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchPrices() {
      const params = new URLSearchParams();
      if (categorySlug) params.set('category', categorySlug);
      if (city) params.set('city', city);

      try {
        const res = await fetch(`/api/prices/average?${params}`);
        const data = await res.json();
        setPrices(data.prices || []);
      } catch {
        // Silent fail
      } finally {
        setLoading(false);
      }
    }

    fetchPrices();
  }, [categorySlug, city]);

  if (loading || prices.length === 0) return null;

  return (
    <div className={className}>
      <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
        <CircleDollarSign size={20} className="text-[#6c8aff]" />
        {t('prices.averagePrices')}
        {city && <span className="text-sm font-normal text-gray-500">— {city}</span>}
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {prices.map((price) => (
          <div
            key={price.category_id}
            className="flex items-center gap-3 p-3 rounded-xl bg-white/72 backdrop-blur-md border border-white/60 hover:bg-white/88 hover:border-white/80 transition-colors"
          >
            <span className="text-2xl">{price.category?.icon || '📋'}</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">
                {getCategoryName(price.category, language)}
              </p>
              <p className="text-xs text-gray-500">
                {price.provider_count} {t('prices.providers')}
              </p>
            </div>
            <div className="text-right">
              <p className="font-bold text-[#6c8aff]">
                {price.avg_price_from != null ? `${price.avg_price_from}` : '—'}
                {price.avg_price_to != null ? `–${price.avg_price_to}` : ''} €
              </p>
              {price.min_price != null && price.max_price != null && (
                <p className="text-xs text-gray-500">
                  {price.min_price}–{price.max_price} €
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
