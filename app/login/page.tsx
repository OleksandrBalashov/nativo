'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { useTranslation } from '@/lib/i18n';

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();
  const { t } = useTranslation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // If already authenticated, redirect to home
  // Use getUser() instead of getSession() to validate server-side (avoids stale cache after logout)
  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        window.location.href = '/';
      }
    });
  }, []);

  // Show error/success from URL params (e.g., OAuth callback errors, registration success)
  useEffect(() => {
    const errorParam = searchParams.get('error');
    const registered = searchParams.get('registered');
    const confirm = searchParams.get('confirm');

    if (errorParam) {
      // Map error codes to translated messages
      if (errorParam === 'auth_email_exists') {
        setError(t('auth.login.emailExistsOAuth'));
      } else if (errorParam === 'registration_failed') {
        setError(t('auth.login.registrationFailed'));
      } else if (errorParam.toLowerCase().includes('invalid login credentials')) {
        setError(t('auth.login.invalidCredentials'));
      } else {
        setError(errorParam);
      }
    }
    if (registered === 'true') {
      if (confirm === 'email') {
        setSuccess(t('auth.login.registeredConfirmEmail'));
      } else {
        setSuccess(t('auth.login.registeredSuccess'));
      }
    }
    const message = searchParams.get('message');
    if (message === 'registration_disabled') {
      setError(t('auth.register.registrationDisabled'));
    }
  }, [searchParams, t]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      // Full page reload to re-render server layout with new session cookies
      const redirect = new URLSearchParams(window.location.search).get('redirect');
      window.location.href = redirect && redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/';
    } catch (err: any) {
      setError(err.message || t('auth.login.errorDefault'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        if (error.message.includes('provider is not enabled')) {
          setError(t('auth.login.googleUnavailable'));
        } else {
          setError(error.message);
        }
      }
    } catch (err: any) {
      setError(t('auth.login.googleError'));
    }
  };

  return (
    <div className="relative min-h-[80vh] flex items-center justify-center py-12 px-4  overflow-hidden">
      <div className="relative w-full max-w-md bg-white/88 backdrop-blur-2xl border border-white/70 rounded-2xl p-8 shadow-lg animate-slide-up">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-semibold text-[#111827]">{t('auth.login.title')}</h1>
          <p className="text-gray-500 text-sm mt-1">{t('auth.login.subtitle')}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div role="alert" className="p-3 bg-red-50 text-red-600 rounded-2xl text-sm border border-red-200 transition-all duration-300">
              {error}
            </div>
          )}

          {success && (
            <div role="alert" className="p-3 bg-green-50 text-green-600 rounded-2xl text-sm border border-green-200 transition-all duration-300">
              {success}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-600 mb-1.5">{t('auth.login.email')}</label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="your@email.com"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-600 mb-1.5">{t('auth.login.password')}</label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={"\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022"}
              required
            />
          </div>

          <div className="flex justify-end">
            <Link href="/forgot-password" className="text-sm text-[#6c8aff] hover:text-[#5b7eff] transition-colors duration-300">
              {t('auth.login.forgotPassword')}
            </Link>
          </div>

          <Button type="submit" className="w-full bg-[#6c8aff] hover:bg-[#5b7eff] text-white font-medium text-sm rounded-2xl transition-all duration-300" isLoading={isLoading}>
            {t('auth.login.submit')}
          </Button>
        </form>

        <div className="mt-6">
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-transparent text-gray-500">{t('auth.login.or')}</span>
            </div>
          </div>

          <button
            type="button"
            className="w-full mt-4 flex items-center justify-center gap-2 px-4 py-2.5 text-gray-600 text-sm font-medium rounded-2xl border border-white/65 bg-white/55 backdrop-blur-md hover:bg-white/75 hover:border-white/80 hover:shadow-sm transition-all duration-300"
            onClick={handleGoogleLogin}
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            {t('auth.login.google')}
          </button>
        </div>

        <p className="mt-6 text-center text-sm text-gray-500">
          {t('auth.login.noAccount')}{' '}
          <Link href="/register" className="text-[#6c8aff] hover:text-[#5b7eff] font-medium transition-colors duration-300">
            {t('auth.login.register')}
          </Link>
        </p>
      </div>
    </div>
  );
}
