'use client'

import { useEffect, useState, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'

interface PresenceState {
  [userId: string]: {
    online: boolean
    lastSeen: string
  }
}

export function usePresence(channelName: string, currentUserId: string | null) {
  const [presenceState, setPresenceState] = useState<PresenceState>({})
  const supabase = createClient()
  const channelRef = useRef<any>(null)

  useEffect(() => {
    if (!currentUserId || !channelName) return

    const channel = supabase.channel(channelName, {
      config: { presence: { key: currentUserId } },
    })

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState()
        const mapped: PresenceState = {}

        Object.entries(state).forEach(([key, presences]: [string, any]) => {
          if (Array.isArray(presences) && presences.length > 0) {
            mapped[key] = {
              online: true,
              lastSeen: new Date().toISOString(),
            }
          }
        })

        setPresenceState(mapped)
      })
      .on('presence', { event: 'join' }, ({ key }: { key: string }) => {
        setPresenceState((prev) => ({
          ...prev,
          [key]: { online: true, lastSeen: new Date().toISOString() },
        }))
      })
      .on('presence', { event: 'leave' }, ({ key }: { key: string }) => {
        setPresenceState((prev) => ({
          ...prev,
          [key]: { online: false, lastSeen: new Date().toISOString() },
        }))
      })
      .subscribe(async (status: string) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            online: true,
            lastSeen: new Date().toISOString(),
          })
        }
      })

    channelRef.current = channel

    return () => {
      supabase.removeChannel(channel)
    }
  }, [channelName, currentUserId])

  const isOnline = (userId: string) => presenceState[userId]?.online ?? false
  const getLastSeen = (userId: string) => presenceState[userId]?.lastSeen ?? null

  return { presenceState, isOnline, getLastSeen }
}
