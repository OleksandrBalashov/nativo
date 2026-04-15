'use client';

import Link from 'next/link';
import Image from 'next/image';
import { categoryImages, getCategoryName } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import { ArrowRight } from 'lucide-react';
import type { Category } from '@/types';

interface CategoryCardProps {
  category: Category;
  count?: number;
}

export function CategoryCard({ category, count }: CategoryCardProps) {
  const { t, language } = useTranslation();
  const image = categoryImages[category.slug] || categoryImages.default;

  return (
    <Link href={`/providers?category=${category.id}`} className="group block" aria-label={`View providers in ${getCategoryName(category, language)}`}>
      <div className="relative overflow-hidden rounded-2xl bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass transition-all duration-500 ease-out hover:bg-white/88 hover:border-white/80 hover:shadow-glass-hover hover:-translate-y-1">
        {/* Photo */}
        <div className="relative w-full h-40 overflow-hidden">
          <Image
            src={image}
            alt={getCategoryName(category, language)}
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
        </div>

        {/* Content */}
        <div className="p-4 text-center">
          <h3 className="font-semibold text-gray-900 transition-colors duration-300 group-hover:text-[#6c8aff]">
            {getCategoryName(category, language)}
          </h3>

          {count !== undefined && (
            <p className="text-sm text-gray-500 mt-1">
              {t('categories.providerCount', { count })}
            </p>
          )}

          <div className="mt-2 flex items-center justify-center text-[#6c8aff] opacity-0 group-hover:opacity-100 transition-all duration-500 ease-out transform translate-y-2 group-hover:translate-y-0">
            <ArrowRight size={18} />
          </div>
        </div>
      </div>
    </Link>
  );
}
