import { useEffect, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';

const HEARTBEAT_INTERVAL = 60000; // 1 minute

export function ActivityTracker() {
  const { user } = useAuth();
  const lastHeartbeat = useRef<number>(0);

  useEffect(() => {
    if (!user?.id) return;

    async function sendHeartbeat() {
      const now = Date.now();
      if (now - lastHeartbeat.current < HEARTBEAT_INTERVAL / 2) return;
      lastHeartbeat.current = now;

      try {
        await supabase
          .from('users')
          .update({ last_seen: new Date().toISOString() })
          .eq('id', user!.id);
      } catch {
        // Silently fail - not critical
      }
    }

    // Initial heartbeat
    sendHeartbeat();

    // Periodic heartbeat
    const interval = setInterval(sendHeartbeat, HEARTBEAT_INTERVAL);

    // Send heartbeat when app comes to foreground
    const subscription = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') {
        sendHeartbeat();
      }
    });

    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, [user?.id]);

  return null;
}
