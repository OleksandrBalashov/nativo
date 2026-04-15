'use client';

import { useEffect, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';

const HEARTBEAT_INTERVAL = 60000; // 1 minute

export function ActivityTracker() {
  const supabase = createClient();
  const lastHeartbeat = useRef<number>(0);

  useEffect(() => {
    async function sendHeartbeat() {
      // Prevent too frequent heartbeats
      const now = Date.now();
      if (now - lastHeartbeat.current < HEARTBEAT_INTERVAL / 2) return;

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      lastHeartbeat.current = now;

      try {
        await fetch('/api/users/heartbeat', { method: 'POST' });
      } catch (error) {
        // Silently fail - not critical
      }
    }

    // Initial heartbeat
    sendHeartbeat();

    // Set up interval
    const interval = setInterval(sendHeartbeat, HEARTBEAT_INTERVAL);

    // Send heartbeat on user activity
    const handleActivity = () => {
      sendHeartbeat();
    };

    // Listen to various user activities
    window.addEventListener('mousemove', handleActivity, { passive: true });
    window.addEventListener('keydown', handleActivity, { passive: true });
    window.addEventListener('click', handleActivity, { passive: true });
    window.addEventListener('scroll', handleActivity, { passive: true });

    // Send heartbeat when tab becomes visible
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        sendHeartbeat();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(interval);
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('click', handleActivity);
      window.removeEventListener('scroll', handleActivity);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // This component renders nothing
  return null;
}

// Utility function to check if user is online
// Considers user online if last_seen is within the last 5 minutes
export function isUserOnline(lastSeen: string | null): boolean {
  if (!lastSeen) return false;

  const lastSeenDate = new Date(lastSeen);
  const now = new Date();
  const diffMinutes = (now.getTime() - lastSeenDate.getTime()) / (1000 * 60);

  return diffMinutes <= 5;
}

// Format last seen time
export function formatLastSeen(lastSeen: string | null): string {
  if (!lastSeen) return 'Невідомо';

  const lastSeenDate = new Date(lastSeen);
  const now = new Date();
  const diffMinutes = Math.floor((now.getTime() - lastSeenDate.getTime()) / (1000 * 60));

  if (diffMinutes < 1) return 'Щойно в мережі';
  if (diffMinutes < 5) return 'В мережі';
  if (diffMinutes < 60) return `${diffMinutes} хв тому`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} год тому`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Вчора';
  if (diffDays < 7) return `${diffDays} дні тому`;

  return lastSeenDate.toLocaleDateString('uk-UA');
}
