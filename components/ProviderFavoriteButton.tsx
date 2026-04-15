'use client';

import { useFavorites } from '@/hooks/useFavorites';
import { useRouter } from 'next/navigation';
import { useTranslation } from '@/lib/i18n';
import { Button } from '@/components/ui/button';

export function ProviderFavoriteButton({ providerId }: { providerId: string }) {
  const { isFavorite, toggleFavorite, userId } = useFavorites();
  const router = useRouter();
  const { t } = useTranslation();

  const active = isFavorite(providerId);

  async function handleClick() {
    if (!userId) {
      router.push('/login?redirect=/providers/' + providerId);
      return;
    }
    await toggleFavorite(providerId);
  }

  return (
    <Button variant="outline" className="w-full" onClick={handleClick}>
      {active ? '❤️' : '🤍'} {active ? t('favorites.remove') : t('favorites.add')}
    </Button>
  );
}
