import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { supabase } from './supabase';
import type { User } from './types';
import type { Session } from '@supabase/supabase-js';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';

WebBrowser.maybeCompleteAuthSession();

/** Extract access_token & refresh_token from a URL fragment (#access_token=...&refresh_token=...) */
function extractTokensFromUrl(url: string): { access_token: string; refresh_token: string } | null {
  try {
    const hashPart = url.split('#')[1];
    if (!hashPart) return null;
    const params = new URLSearchParams(hashPart);
    const access_token = params.get('access_token');
    const refresh_token = params.get('refresh_token');
    if (access_token && refresh_token) return { access_token, refresh_token };
    return null;
  } catch {
    return null;
  }
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, fullName: string, city?: string, country?: string) => Promise<{ error?: string }>;
  signInWithGoogle: () => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  isLoading: true,
  signIn: async () => ({}),
  signUp: async () => ({}),
  signInWithGoogle: async () => ({}),
  signOut: async () => {},
  refreshProfile: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadProfile = useCallback(async (userId: string) => {
    const { data } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();
    if (data) setUser(data);
  }, []);

  // Handle deep links containing auth tokens (fallback when openAuthSessionAsync misses the redirect)
  useEffect(() => {
    function handleAuthUrl(url: string) {
      if (!url || !url.includes('auth/callback')) return;
      // Implicit flow: tokens in #fragment
      const tokens = extractTokensFromUrl(url);
      if (tokens) {
        supabase.auth.setSession(tokens);
        return;
      }
      // PKCE flow: code in query params
      const codeMatch = url.match(/[?&]code=([^&#]+)/);
      if (codeMatch) {
        const code = decodeURIComponent(codeMatch[1]);
        supabase.auth.exchangeCodeForSession(code);
      }
    }

    // Check if the app was opened via a deep link with auth tokens
    Linking.getInitialURL().then((url) => {
      if (url) handleAuthUrl(url);
    });

    // Listen for deep links while the app is running
    const sub = Linking.addEventListener('url', ({ url }) => handleAuthUrl(url));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      if (s?.user) {
        loadProfile(s.user.id);
      }
      setIsLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (s?.user) {
        loadProfile(s.user.id);
      } else {
        setUser(null);
      }
    });

    return () => subscription.unsubscribe();
  }, [loadProfile]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return {};
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName: string, city?: string, country?: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName, city, country },
      },
    });
    if (error) return { error: error.message };

    if (data.user) {
      await supabase.from('users').upsert({
        id: data.user.id,
        email,
        full_name: fullName,
        city: city || null,
        ...(country ? { country } : {}),
      });
    }
    return {};
  }, []);

  const signInWithGoogle = useCallback(async () => {
    // The web bridge URL must be whitelisted in Supabase Dashboard → Auth → Redirect URLs.
    // After Google OAuth, Supabase redirects to /auth/mobile-redirect?returnTo=exp://...&code=...
    // That route issues a 302 redirect directly to exp://..., which ASWebAuthenticationSession
    // on iOS intercepts by its custom scheme — closing the browser and returning the URL to the app.
    const appUrl = process.env.EXPO_PUBLIC_APP_URL || 'https://nativo-dimitriy-samus-projects.vercel.app';
    const mobileReturnUrl = Linking.createURL('auth/callback');
    const webBridgeBaseUrl = `${appUrl}/auth/mobile-redirect`;
    const webRedirectUrl = `${webBridgeBaseUrl}?returnTo=${encodeURIComponent(mobileReturnUrl)}`;

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: webRedirectUrl,
        skipBrowserRedirect: true,
      },
    });
    if (error) return { error: error.message };
    if (!data.url) return { error: 'No auth URL returned' };

    // Always use mobileReturnUrl (exp:// or nativo://) as returnUrl.
    // iOS ASWebAuthenticationSession extracts the scheme from returnUrl (callbackURLScheme = 'exp')
    // and automatically closes when any redirect matches that scheme — including server-side 302s.
    // Previously, passing an https:// URL caused SFSafariViewController to be used instead,
    // which has no auto-close behaviour and left the browser open.
    const result = await WebBrowser.openAuthSessionAsync(data.url, mobileReturnUrl);

    if (result.type === 'success' && result.url) {
      // Try implicit flow: #access_token=...&refresh_token=... in URL fragment
      const tokens = extractTokensFromUrl(result.url);
      if (tokens) {
        const { error: sessionError } = await supabase.auth.setSession(tokens);
        if (sessionError) return { error: sessionError.message };
        return {};
      }

      // Try PKCE flow: ?code=... in query string.
      // Use regex instead of new URL() — custom schemes like exp:// may not parse correctly
      // in all React Native JS engines.
      const codeMatch = result.url.match(/[?&]code=([^&#]+)/);
      if (codeMatch) {
        const code = decodeURIComponent(codeMatch[1]);
        const { error: sessionError } = await supabase.auth.exchangeCodeForSession(code);
        if (sessionError) return { error: sessionError.message };
        return {};
      }
    }
    // result.type === 'cancel' | 'dismiss': user closed the browser manually
    return {};
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session?.user) {
      await loadProfile(session.user.id);
    }
  }, [session, loadProfile]);

  return (
    <AuthContext.Provider
      value={{ user, session, isLoading, signIn, signUp, signInWithGoogle, signOut, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}
