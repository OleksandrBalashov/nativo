'use client';

import { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useSessionTimeout, SessionTimeoutWarning } from '@/hooks/useSessionTimeout';

interface SessionContextType {
  isAuthenticated: boolean;
  isSessionReady: boolean;
  extendSession: () => void;
}

const SessionContext = createContext<SessionContextType>({
  isAuthenticated: false,
  isSessionReady: false,
  extendSession: () => {},
});

export function useSession() {
  return useContext(SessionContext);
}

interface SessionProviderProps {
  children: ReactNode;
  timeoutMinutes?: number;
}

export function SessionProvider({ children, timeoutMinutes = 30 }: SessionProviderProps) {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isSessionReady, setIsSessionReady] = useState(false);
  const [showWarning, setShowWarning] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const wasAuthenticatedRef = useRef(false);

  // Check auth status on mount
  useEffect(() => {
    const supabase = createClient();

    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const authed = !!session;
      setIsAuthenticated(authed);
      wasAuthenticatedRef.current = authed;
      setIsSessionReady(true);
    };

    checkAuth();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const authed = !!session;
      setIsAuthenticated(authed);

      if (event === 'SIGNED_OUT') {
        setShowWarning(false);
        // Refresh server components after logout to update Header, etc.
        if (wasAuthenticatedRef.current) {
          wasAuthenticatedRef.current = false;
          router.refresh();
        }
      } else if (event === 'TOKEN_REFRESHED' && authed) {
        // Silently refresh server components when token is auto-renewed
        router.refresh();
      } else if (authed) {
        // SIGNED_IN: do NOT call router.refresh() here — the login page already
        // calls window.location.href which does a full reload. Calling router.refresh()
        // simultaneously causes a race condition that makes login require two attempts.
        wasAuthenticatedRef.current = true;
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [router]);

  const handleWarning = useCallback((seconds: number) => {
    setShowWarning(true);
    setRemainingSeconds(seconds);
  }, []);

  const handleLogout = useCallback(() => {
    setShowWarning(false);
    setIsAuthenticated(false);
    // Note: actual logout handled by hook, this is just for cleanup
  }, []);

  const { extendSession } = useSessionTimeout({
    timeoutMinutes,
    warningMinutes: 5,
    onWarning: handleWarning,
    onLogout: handleLogout,
    enabled: isAuthenticated,
  });

  const handleExtend = useCallback(() => {
    setShowWarning(false);
    extendSession();
  }, [extendSession]);

  const handleManualLogout = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    setShowWarning(false);
    window.location.href = '/login';
  }, []);

  return (
    <SessionContext.Provider value={{ isAuthenticated, isSessionReady, extendSession }}>
      {children}
      {showWarning && isAuthenticated && (
        <SessionTimeoutWarning
          remainingSeconds={remainingSeconds}
          onExtend={handleExtend}
          onLogout={handleManualLogout}
        />
      )}
    </SessionContext.Provider>
  );
}
