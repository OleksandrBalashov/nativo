'use client';

import { useState } from 'react';
import { Heart } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useFavorites } from '@/hooks/useFavorites';
import { useTranslation } from '@/lib/i18n';

interface FavoriteButtonProps {
  providerId: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function FavoriteButton({ providerId, size = 'sm', className = '' }: FavoriteButtonProps) {
  const { isFavorite, toggleFavorite, userId } = useFavorites();
  const router = useRouter();
  const { t } = useTranslation();
  const [animating, setAnimating] = useState(false);

  const active = isFavorite(providerId);
  const iconPx = size === 'md' ? 24 : 20;
  const btnSize = size === 'md' ? 'p-2.5' : 'p-2';

  async function handleClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    if (!userId) {
      router.push('/login?redirect=/providers');
      return;
    }

    setAnimating(true);
    await toggleFavorite(providerId);
    setTimeout(() => setAnimating(false), 300);
  }

  return (
    <button
      onClick={handleClick}
      className={`inline-flex items-center justify-center ${btnSize} rounded-full transition-all duration-300 ${
        active
          ? 'bg-red-500/10 text-red-400 hover:bg-red-500/15'
          : 'bg-white/90 text-gray-500 hover:text-red-400 hover:bg-red-500/10'
      } backdrop-blur-sm ${animating ? 'scale-125' : 'scale-100'} ${className}`}
      title={active ? t('favorites.remove') : t('favorites.add')}
      aria-label={active ? t('favorites.remove') : t('favorites.add')}
    >
      <Heart size={iconPx} fill={active ? 'currentColor' : 'none'} strokeWidth={active ? 0 : 2} />
    </button>
  );
}
