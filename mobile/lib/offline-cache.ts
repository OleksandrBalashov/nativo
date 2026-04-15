/**
 * Offline cache for provider data.
 *
 * Stores a limited set of recently-viewed and saved providers
 * in AsyncStorage so they can be browsed without network access.
 *
 * Keys:
 *   nativo-offline-providers  — Array of cached providers (max 50)
 *   nativo-offline-ts         — Timestamp of last cache update
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const CACHE_KEY = 'nativo-offline-providers';
const CACHE_TS_KEY = 'nativo-offline-ts';
const MAX_PROVIDERS = 50;
/** Cache is considered stale after 24 hours */
export const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export interface CachedProvider {
  id: string;
  title: string;
  city: string;
  rating: number;
  reviews_count: number;
  price_from: number | null;
  price_to: number | null;
  description: string | null;
  avatar_url: string | null;
  full_name: string | null;
  category_name: string | null;
  languages_spoken: string[];
  cachedAt: number;
}

// ------------------------------------------------------------------
// Read
// ------------------------------------------------------------------

export async function getCachedProviders(): Promise<CachedProvider[]> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as CachedProvider[];
  } catch {
    return [];
  }
}

export async function getCacheAge(): Promise<number | null> {
  try {
    const ts = await AsyncStorage.getItem(CACHE_TS_KEY);
    return ts ? Date.now() - Number(ts) : null;
  } catch {
    return null;
  }
}

export async function isCacheStale(): Promise<boolean> {
  const age = await getCacheAge();
  if (age === null) return true;
  return age > CACHE_TTL_MS;
}

// ------------------------------------------------------------------
// Write
// ------------------------------------------------------------------

/**
 * Add or update a provider in the offline cache.
 * Maintains recency order — newest access is first.
 */
export async function cacheProvider(provider: CachedProvider): Promise<void> {
  try {
    const current = await getCachedProviders();
    const filtered = current.filter((p) => p.id !== provider.id);
    const next = [{ ...provider, cachedAt: Date.now() }, ...filtered].slice(0, MAX_PROVIDERS);
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(next));
    await AsyncStorage.setItem(CACHE_TS_KEY, String(Date.now()));
  } catch {
    // Silently fail — storage may be full or unavailable
  }
}

/**
 * Bulk-replace the entire cache (e.g., after a sync with favorites).
 */
export async function setCachedProviders(providers: CachedProvider[]): Promise<void> {
  try {
    const limited = providers.slice(0, MAX_PROVIDERS).map((p) => ({
      ...p,
      cachedAt: p.cachedAt || Date.now(),
    }));
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(limited));
    await AsyncStorage.setItem(CACHE_TS_KEY, String(Date.now()));
  } catch {
    // Silently fail
  }
}

export async function clearProviderCache(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([CACHE_KEY, CACHE_TS_KEY]);
  } catch {
    // Silently fail
  }
}
