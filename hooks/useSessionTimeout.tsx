'use client';

import { useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useTranslation } from '@/lib/i18n';
import { Clock } from 'lucide-react';

interface UseSessionTimeoutOptions {
  timeoutMinutes?: number; // Default 30 minutes
  warningMinutes?: number; // Warning before logout, default 5 minutes
  onWarning?: (remainingSeconds: number) => void;
  onLogout?: () => void;
  enabled?: boolean;
}

const ACTIVITY_EVENTS = [
  'mousedown',
  'mousemove',
  'keydown',
  'scroll',
  'touchstart',
  'click',
];

const STORAGE_KEY = 'nativo_last_activity';

export function useSessionTimeout({
  timeoutMinutes = 30,
  warningMinutes = 5,
  onWarning,
  onLogout,
  enabled = true,
}: UseSessionTimeoutOptions = {}) {
  const router = useRouter();
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warningRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warningIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastActivityRef = useRef<number>(Date.now());
  const warningActiveRef = useRef(false);

  const timeoutMs = timeoutMinutes * 60 * 1000;
  const warningMs = warningMinutes * 60 * 1000;
  const warningStartMs = timeoutMs - warningMs;

  const handleLogout = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();

    // Clear activity timestamp
    localStorage.removeItem(STORAGE_KEY);

    if (onLogout) {
      onLogout();
    } else {
      router.push('/login?reason=session_timeout');
    }
  }, [router, onLogout]);

  const clearTimers = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (warningRef.current) {
      clearTimeout(warningRef.current);
      warningRef.current = null;
    }
    if (warningIntervalRef.current) {
      clearInterval(warningIntervalRef.current);
      warningIntervalRef.current = null;
    }
  }, []);

  const resetTimers = useCallback(() => {
    clearTimers();
    warningActiveRef.current = false;

    const now = Date.now();
    lastActivityRef.current = now;

    // Store activity time for cross-tab sync
    try {
      localStorage.setItem(STORAGE_KEY, now.toString());
    } catch {
      // Ignore storage errors
    }

    // Set warning timer
    if (onWarning && warningStartMs > 0) {
      warningRef.current = setTimeout(() => {
        warningActiveRef.current = true;
        // Start countdown interval
        let remainingSeconds = Math.floor(warningMs / 1000);
        onWarning(remainingSeconds);

        warningIntervalRef.current = setInterval(() => {
          remainingSeconds -= 1;
          onWarning(Math.max(remainingSeconds, 0));

          if (remainingSeconds <= 0) {
            if (warningIntervalRef.current) {
              clearInterval(warningIntervalRef.current);
              warningIntervalRef.current = null;
            }
            handleLogout();
          }
        }, 1000);
      }, warningStartMs);
    }

    // Set logout timer (fallback if no warning)
    if (!onWarning || warningStartMs <= 0) {
      timeoutRef.current = setTimeout(() => {
        handleLogout();
      }, timeoutMs);
    }
  }, [clearTimers, handleLogout, onWarning, timeoutMs, warningMs, warningStartMs]);

  // Extend session (useful when user acknowledges warning)
  const extendSession = useCallback(() => {
    warningActiveRef.current = false;
    resetTimers();
  }, [resetTimers]);

  // Check stored activity on mount and handle cross-tab sync
  useEffect(() => {
    if (!enabled) return;

    // Check if session should already be expired
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const lastActivity = parseInt(stored, 10);
      const elapsed = Date.now() - lastActivity;

      if (elapsed >= timeoutMs) {
        // Session expired while away
        handleLogout();
        return;
      }
    }

    // Listen for storage changes (cross-tab sync)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        // Another tab updated activity, reset our timers
        resetTimers();
      }
    };

    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [enabled, timeoutMs, handleLogout, resetTimers]);

  // Set up activity listeners
  useEffect(() => {
    if (!enabled) return;

    // Throttle activity updates to avoid excessive timer resets
    let lastReset = Date.now();
    const throttleMs = 10000; // Only reset every 10 seconds on activity

    const handleActivity = () => {
      // Don't reset timers while warning is showing — the user must
      // explicitly click "Continue Session" or the countdown runs to 0
      if (warningActiveRef.current) return;

      const now = Date.now();
      if (now - lastReset >= throttleMs) {
        lastReset = now;
        resetTimers();
      }
    };

    // Initial timer setup
    resetTimers();

    // Add activity listeners
    ACTIVITY_EVENTS.forEach((event) => {
      document.addEventListener(event, handleActivity, { passive: true });
    });

    return () => {
      clearTimers();
      ACTIVITY_EVENTS.forEach((event) => {
        document.removeEventListener(event, handleActivity);
      });
    };
  }, [enabled, resetTimers, clearTimers]);

  return {
    extendSession,
    resetTimers,
  };
}

// Component to show session timeout warning
interface SessionTimeoutWarningProps {
  remainingSeconds: number;
  onExtend: () => void;
  onLogout: () => void;
}

export function SessionTimeoutWarning({
  remainingSeconds,
  onExtend,
  onLogout,
}: SessionTimeoutWarningProps) {
  const { t } = useTranslation();
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const timeDisplay = minutes > 0
    ? `${minutes}:${seconds.toString().padStart(2, '0')}`
    : `${seconds}${t('session.seconds')}`;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-white border border-gray-200 rounded-2xl p-6 max-w-md mx-4 shadow-card">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 bg-amber-500/10 rounded-full">
            <Clock size={24} className="text-amber-400" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900">
            {t('session.expiringTitle')}
          </h3>
        </div>

        <p className="text-gray-500 mb-4">
          {t('session.expiringDescription')}{' '}
          <span className="font-bold text-red-400 font-mono">{timeDisplay}</span>.
        </p>

        <p className="text-sm text-gray-500 mb-6">
          {t('session.continueHint')}
        </p>

        <div className="flex gap-3">
          <button
            onClick={onExtend}
            className="flex-1 px-4 py-2.5 bg-gradient-to-r from-[#6c8aff] to-[#5b7eff] text-white rounded-xl hover:shadow-lg hover:shadow-[#6c8aff]/20 transition-all duration-300 font-medium"
          >
            {t('session.continueSession')}
          </button>
          <button
            onClick={onLogout}
            className="px-4 py-2.5 border border-gray-200 text-gray-500 rounded-xl hover:border-gray-300 hover:text-gray-900 transition-all duration-300"
          >
            {t('session.logout')}
          </button>
        </div>
      </div>
    </div>
  );
}
