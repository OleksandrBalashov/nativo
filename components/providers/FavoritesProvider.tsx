'use client';

import { createContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { createClient } from '@/lib/supabase/client';

interface FavoritesContextValue {
  favoriteIds: Set<string>;
  loading: boolean;
  userId: string | null;
  toggleFavorite: (providerId: string) => Promise<boolean>;
  isFavorite: (providerId: string) => boolean;
}

export const FavoritesContext = createContext<FavoritesContextValue | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }
      setUserId(user.id);

      const { data } = await supabase
        .from('favorites')
        .select('provider_id')
        .eq('user_id', user.id);

      if (data) {
        setFavoriteIds(new Set(data.map((f: { provider_id: string }) => f.provider_id)));
      }
      setLoading(false);
    }
    load();
  }, []);

  const toggleFavorite = useCallback(async (providerId: string): Promise<boolean> => {
    if (!userId) return false;

    const isFav = favoriteIds.has(providerId);

    // Optimistic update
    setFavoriteIds(prev => {
      const next = new Set(prev);
      if (isFav) {
        next.delete(providerId);
      } else {
        next.add(providerId);
      }
      return next;
    });

    try {
      if (isFav) {
        const res = await fetch(`/api/favorites?provider_id=${providerId}`, { method: 'DELETE' });
        if (!res.ok) throw new Error();
      } else {
        const res = await fetch('/api/favorites', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ provider_id: providerId }),
        });
        if (!res.ok) throw new Error();
      }
      return !isFav;
    } catch {
      // Revert on error
      setFavoriteIds(prev => {
        const next = new Set(prev);
        if (isFav) {
          next.add(providerId);
        } else {
          next.delete(providerId);
        }
        return next;
      });
      return isFav;
    }
  }, [userId, favoriteIds]);

  const isFavorite = useCallback((providerId: string) => {
    return favoriteIds.has(providerId);
  }, [favoriteIds]);

  return (
    <FavoritesContext.Provider value={{ favoriteIds, loading, userId, toggleFavorite, isFavorite }}>
      {children}
    </FavoritesContext.Provider>
  );
}
