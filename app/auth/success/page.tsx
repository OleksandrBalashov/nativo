'use client';

import { useEffect } from 'react';
import { useTranslation } from '@/lib/i18n';

export default function AuthSuccessPage() {
  const { t } = useTranslation();

  useEffect(() => {
    async function applyReferralAndRedirect() {
      // Auto-apply referral code if the user came via a referral link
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
      // Force a FULL page reload to guarantee the server layout re-renders
      // with the new session cookies.
      window.location.href = '/';
    }
    applyReferralAndRedirect();
  }, []);

  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="text-center">
        <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-green-100 flex items-center justify-center">
          <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <p className="text-muted-foreground">{t('auth.success.loggingIn')}</p>
      </div>
    </div>
  );
}
