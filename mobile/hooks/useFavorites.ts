import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';

export function useFavorites() {
  const { user } = useAuth();
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  const fetchFavorites = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('favorites')
      .select('provider_id')
      .eq('user_id', user.id);
    if (data) {
      setFavoriteIds(new Set(data.map((f) => f.provider_id)));
    }
  }, [user]);

  useEffect(() => { fetchFavorites(); }, [fetchFavorites]);

  const toggleFavorite = useCallback(async (providerId: string) => {
    if (!user) return;
    const isFav = favoriteIds.has(providerId);

    if (isFav) {
      await supabase.from('favorites').delete()
        .eq('user_id', user.id)
        .eq('provider_id', providerId);
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        next.delete(providerId);
        return next;
      });
    } else {
      await supabase.from('favorites').insert({
        user_id: user.id,
        provider_id: providerId,
      });
      setFavoriteIds((prev) => new Set(prev).add(providerId));
    }
  }, [user, favoriteIds]);

  const isFavorite = useCallback((providerId: string) => {
    return favoriteIds.has(providerId);
  }, [favoriteIds]);

  return { favoriteIds, toggleFavorite, isFavorite, refresh: fetchFavorites };
}
