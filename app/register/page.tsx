'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { getCitiesForCountry, SUPPORTED_COUNTRIES } from '@/types';
import { useTranslation } from '@/lib/i18n';

export default function RegisterPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();
  const { t, language } = useTranslation();

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    full_name: '',
    country: 'DE',
    city: '',
  });
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [registrationDisabled, setRegistrationDisabled] = useState(false);

  // Capture referral code from URL and persist in localStorage
  useEffect(() => {
    const ref = searchParams.get('ref');
    if (ref) {
      localStorage.setItem('nativo_ref_code', ref);
    }
  }, [searchParams]);

  // Show message from URL params (e.g., redirect from login with unregistered Google account)
  useEffect(() => {
    const message = searchParams.get('message');
    if (message === 'register_first') {
      setInfo(t('auth.register.registerFirst'));
    }
  }, [searchParams, t]);

  // Check if registration is currently enabled
  useEffect(() => {
    const supabaseClient = createClient();
    (supabaseClient as any).from('settings')
      .select('value')
      .eq('key', 'registrationEnabled')
      .single()
      .then(({ data }: { data: { value: string } | null }) => {
        if (data?.value === 'false') setRegistrationDisabled(true);
      })
      .catch(() => {});
  }, []);

  const handleChange = (e: { target: { name?: string; value: string } }) => {
    if (e.target.name) {
      setFormData({ ...formData, [e.target.name]: e.target.value });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (formData.password !== formData.confirmPassword) {
      setError(t('auth.register.passwordMismatch'));
      return;
    }

    if (formData.password.length < 8) {
      setError(t('auth.register.passwordMinLength'));
      return;
    }

    if (!/[A-Z]/.test(formData.password) || !/[a-z]/.test(formData.password) || !/[0-9]/.test(formData.password)) {
      setError(t('auth.register.passwordRequirements'));
      return;
    }

    setIsLoading(true);

    try {
      // Clean up any orphaned profile (exists in public.users but not in auth.users)
      // This prevents "Database error saving new user" from a trigger conflict
      await fetch('/api/auth/cleanup-orphan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: formData.email }),
      }).catch(() => {}); // Ignore errors — cleanup is best-effort

      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            full_name: formData.full_name,
            country: formData.country,
            city: formData.city,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (authError) {
        console.error('Auth error:', authError);
        throw authError;
      }

      if (authData.user && !authData.session) {
        // Supabase returns user with empty identities when email already exists
        // (to prevent email enumeration), but no confirmation email is sent
        if (!authData.user.identities?.length) {
          setError(t('auth.register.emailExists'));
          setIsLoading(false);
          return;
        }
        router.push('/verify-email?email=' + encodeURIComponent(formData.email));
        return;
      }

      if (authData.session?.user) {
        const { error: profileError } = await (supabase as any).from('users').insert({
          id: authData.session.user.id,
          email: formData.email,
          full_name: formData.full_name,
          country: formData.country,
          city: formData.city,
          language: 'uk',
        });

        if (profileError && !profileError.message.includes('duplicate')) {
          console.error('Profile error:', profileError);
          throw profileError;
        }

        // Auto-apply referral code if present
        const refCode = localStorage.getItem('nativo_ref_code');
        if (refCode) {
          try {
            await fetch('/api/referrals', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ code: refCode }),
            });
          } catch {} finally {
            localStorage.removeItem('nativo_ref_code');
          }
        }

        // Session exists - user is logged in, full reload to re-render server layout
        window.location.href = '/';
        return;
      }

      router.push('/login?registered=true');
    } catch (err: any) {
      console.error('Registration error:', err);
      if (err.message?.includes('sending confirmation email')) {
        setError(t('auth.register.emailSendError'));
      } else if (err.message?.includes('already registered')) {
        setError(t('auth.register.emailExists'));
      } else if (err.message?.includes('Database error saving new user')) {
        setError(t('auth.register.emailExists'));
      } else {
        setError(err.message || t('auth.register.errorDefault'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleRegister = async () => {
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
          setError(t('auth.register.googleUnavailable'));
        } else {
          setError(error.message);
        }
      }
    } catch (err: any) {
      setError(t('auth.register.googleError'));
    }
  };

  const countryOptions = SUPPORTED_COUNTRIES.map((c) => ({
    value: c.code,
    label: (c[`label_${language}` as keyof typeof c] as string) || c.label_en,
  }));
  const cityOptions = getCitiesForCountry(formData.country).map((city) => ({ value: city, label: city }));

  return (
    <div className="relative min-h-[80vh] flex items-center justify-center py-12 px-4  overflow-hidden">
      <div className="relative w-full max-w-md bg-white/88 backdrop-blur-2xl border border-white/70 rounded-2xl p-8 shadow-lg animate-slide-up">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-semibold text-[#111827]">{t('auth.register.title')}</h1>
          <p className="text-gray-500 text-sm mt-1">{t('auth.register.subtitle')}</p>
        </div>

        {registrationDisabled && (
          <div className="mb-4 p-4 bg-[#f59e0b]/5 border border-[#f59e0b]/20 rounded-2xl">
            <p className="text-sm text-[#92400e] font-medium">{t('auth.register.registrationDisabled')}</p>
            <p className="text-xs text-[#92400e]/70 mt-1">{t('auth.register.registrationDisabledDesc')}</p>
          </div>
        )}

        <button
          type="button"
          className="w-full mb-4 flex items-center justify-center gap-2 px-4 py-2.5 text-gray-600 text-sm font-medium rounded-2xl border border-white/65 bg-white/55 backdrop-blur-md hover:bg-white/75 hover:border-white/80 hover:shadow-sm transition-all duration-300"
          onClick={handleGoogleRegister}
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
          {t('auth.register.google')}
        </button>

        <div className="relative mb-4">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-200" />
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-2 bg-transparent text-gray-500">{t('auth.register.orEmail')}</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {info && (
            <div role="status" className="p-3 bg-blue-50 text-[#6c8aff] rounded-2xl text-sm border border-blue-200 transition-all duration-300">
              {info}
            </div>
          )}

          {error && (
            <div role="alert" className="p-3 bg-red-50 text-red-600 rounded-2xl text-sm border border-red-200 transition-all duration-300">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-600 mb-1.5">{t('auth.register.fullName')}</label>
            <Input
              name="full_name"
              value={formData.full_name}
              onChange={handleChange}
              placeholder={t('auth.register.namePlaceholder')}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-600 mb-1.5">{t('auth.register.email')}</label>
            <Input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="your@email.com"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-600 mb-1.5">{t('auth.register.country') || t('common.country') || 'Country'}</label>
            <Select
              name="country"
              value={formData.country}
              onChange={(e) => {
                setFormData({ ...formData, country: e.target.value, city: '' });
              }}
              options={countryOptions}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-600 mb-1.5">{t('auth.register.city')}</label>
            <Select
              name="city"
              value={formData.city}
              onChange={handleChange}
              options={cityOptions}
              placeholder={t('auth.register.cityPlaceholder')}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-600 mb-1.5">{t('auth.register.password')}</label>
            <Input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder={t('auth.register.passwordPlaceholder')}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-600 mb-1.5">{t('auth.register.confirmPassword')}</label>
            <Input
              type="password"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              placeholder={t('auth.register.confirmPlaceholder')}
              required
            />
          </div>

          <Button type="submit" disabled={registrationDisabled} className="w-full bg-[#6c8aff] hover:bg-[#5b7eff] text-white font-medium text-sm rounded-2xl transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed" isLoading={isLoading}>
            {t('auth.register.submit')}
          </Button>

          <p className="text-xs text-gray-500 text-center">
            {t('auth.register.terms')}{' '}
            <Link href="/terms" className="text-[#6c8aff] hover:text-[#5b7eff] transition-colors duration-300">
              {t('auth.register.termsLink')}
            </Link>{' '}
            {t('auth.register.and')}{' '}
            <Link href="/privacy" className="text-[#6c8aff] hover:text-[#5b7eff] transition-colors duration-300">
              {t('auth.register.privacyLink')}
            </Link>
          </p>
        </form>

        <p className="mt-6 text-center text-sm text-gray-500">
          {t('auth.register.hasAccount')}{' '}
          <Link href="/login" className="text-[#6c8aff] hover:text-[#5b7eff] font-medium transition-colors duration-300">
            {t('auth.register.login')}
          </Link>
        </p>
      </div>
    </div>
  );
}
