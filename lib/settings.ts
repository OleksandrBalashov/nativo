/**
 * Server-side settings utility.
 * Reads from the `settings` table with a 30-second in-memory cache
 * so every API route doesn't hit the DB on each request.
 *
 * Usage (in API routes / server components):
 *   const s = await getServerSettings()
 *   if (settingBool(s, 'maintenanceMode', false)) { ... }
 */

import { createAdminClient } from '@/lib/supabase/server'

interface SettingsCache {
  data: Record<string, string>
  timestamp: number
}

let serverCache: SettingsCache | null = null
const CACHE_TTL_MS = 30_000 // 30 seconds

export async function getServerSettings(): Promise<Record<string, string>> {
  const now = Date.now()
  if (serverCache && now - serverCache.timestamp < CACHE_TTL_MS) {
    return serverCache.data
  }
  try {
    const admin = createAdminClient()
    const { data } = await admin.from('settings').select('key, value')
    const result: Record<string, string> = {}
    for (const row of (data || [])) result[row.key] = row.value
    serverCache = { data: result, timestamp: now }
    return result
  } catch {
    // On error, return cached data or empty (fail open)
    return serverCache?.data ?? {}
  }
}

/** Invalidate the cache immediately (call after saving settings). */
export function invalidateSettingsCache() {
  serverCache = null
}

export const settingBool = (
  s: Record<string, string>,
  key: string,
  defaultValue: boolean,
): boolean => (s[key] === undefined ? defaultValue : s[key] === 'true')

export const settingInt = (
  s: Record<string, string>,
  key: string,
  defaultValue: number,
): number => (s[key] === undefined ? defaultValue : parseInt(s[key]) || defaultValue)

export const settingStr = (
  s: Record<string, string>,
  key: string,
  defaultValue: string,
): string => s[key] ?? defaultValue
