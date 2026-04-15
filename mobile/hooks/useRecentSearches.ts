import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'nativo-recent-searches';
const MAX_SEARCHES = 10;

export interface RecentSearch {
  query: string;
  type: 'provider' | 'request';
  timestamp: number;
}

export function useRecentSearches() {
  const [searches, setSearches] = useState<RecentSearch[]>([]);

  // Load from AsyncStorage on mount
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((stored) => {
      if (stored) {
        try {
          const parsed = JSON.parse(stored) as RecentSearch[];
          setSearches(parsed);
        } catch {
          // Ignore corrupt data
        }
      }
    });
  }, []);

  const persist = useCallback(async (items: RecentSearch[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Silently fail – storage may be full
    }
  }, []);

  const addSearch = useCallback((query: string, type: 'provider' | 'request') => {
    const trimmed = query.trim();
    if (!trimmed) return;

    setSearches((prev) => {
      // Remove duplicate if it already exists
      const filtered = prev.filter(
        (s) => !(s.query.toLowerCase() === trimmed.toLowerCase() && s.type === type),
      );
      const next: RecentSearch[] = [
        { query: trimmed, type, timestamp: Date.now() },
        ...filtered,
      ].slice(0, MAX_SEARCHES);

      persist(next);
      return next;
    });
  }, [persist]);

  const removeSearch = useCallback((query: string) => {
    setSearches((prev) => {
      const next = prev.filter((s) => s.query !== query);
      persist(next);
      return next;
    });
  }, [persist]);

  const clearAll = useCallback(() => {
    setSearches([]);
    AsyncStorage.removeItem(STORAGE_KEY);
  }, []);

  return { searches, addSearch, removeSearch, clearAll };
}
