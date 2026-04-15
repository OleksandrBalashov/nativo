'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslation } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { CreditCard } from 'lucide-react';

interface SubscriptionData {
  subscription: {
    plan: string;
    status: string;
    current_period_end?: string;
    cancel_at_period_end?: boolean;
  };
  features: Record<string, any>;
  usage: {
    responses_used: number;
    responses_limit: number;
  };
}

export default function SubscriptionPage() {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const [data, setData] = useState<SubscriptionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [portalLoading, setPortalLoading] = useState(false);

  const success = searchParams.get('success');
  const canceled = searchParams.get('canceled');

  useEffect(() => {
    fetch('/api/subscription')
      .then((res) => res.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  const handleManageSubscription = async () => {
    setPortalLoading(true);
    try {
      const res = await fetch('/api/stripe/create-portal', { method: 'POST' });
      const { url } = await res.json();
      if (url) window.location.href = url;
    } finally {
      setPortalLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-2 border-[#6c8aff] border-t-transparent rounded-full" />
      </div>
    );
  }

  const plan = data?.subscription?.plan || 'free';
  const isPaid = plan !== 'free';
  const usage = data?.usage;

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            <CreditCard size={16} className="mr-2" />
            {t('subscription.dashboardTitle')}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{t('subscription.dashboardTitle')}</h1>
          <p className="text-gray-500 mt-2 text-lg">{t('subscription.currentPlanLabel')}</p>
        </div>
      </div>

      {/* Main Content */}
      <div className="min-h-[50vh]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="max-w-3xl">
            {/* Success/cancel messages */}
            {success && (
              <div className="mb-6 bg-[#22c55e]/10 text-[#22c55e] rounded-2xl p-3 text-sm border border-[#22c55e]/15">
                <div className="font-semibold">{t('subscription.successTitle')}</div>
                <p className="mt-1">{t('subscription.successMessage')}</p>
              </div>
            )}
            {canceled && (
              <div className="mb-6 bg-amber-500/10 text-amber-400 rounded-2xl p-3 text-sm border border-amber-500/15">
                <p>{t('subscription.canceledMessage')}</p>
              </div>
            )}

            {/* Current Plan */}
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 mb-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm font-medium text-gray-500 mb-1.5">{t('subscription.currentPlanLabel')}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <h2 className="text-2xl font-bold text-[#111827] capitalize">{plan}</h2>
                    {isPaid && (
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                        data?.subscription.status === 'active'
                          ? 'bg-[#22c55e]/10 text-[#22c55e]'
                          : 'bg-amber-500/10 text-amber-400'
                      }`}>
                        {data?.subscription.status}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-3xl font-bold text-[#5b7eff]">
                    {plan === 'free' ? '0 €' : plan === 'pro' ? '9.99 €' : '19.99 €'}
                  </p>
                  {isPaid && <p className="text-xs text-gray-500">/{t('subscription.perMonth')}</p>}
                </div>
              </div>

              {isPaid && data?.subscription.current_period_end && (
                <p className="text-sm text-gray-500 mb-4">
                  {data.subscription.cancel_at_period_end
                    ? t('subscription.cancelsAt')
                    : t('subscription.renewsAt')}{' '}
                  {new Date(data.subscription.current_period_end).toLocaleDateString()}
                </p>
              )}

              <div className="flex gap-3">
                {isPaid ? (
                  <Button variant="outline" onClick={handleManageSubscription} disabled={portalLoading} className="rounded-xl">
                    {portalLoading ? t('common.loading') : t('subscription.manageBilling')}
                  </Button>
                ) : (
                  <Link href="/pricing">
                    <Button className="bg-[#6c8aff] hover:bg-[#5b7eff] text-white rounded-xl">
                      {t('subscription.upgrade')}
                    </Button>
                  </Link>
                )}
              </div>
            </div>

            {/* Usage */}
            {usage && (
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 mb-6">
                <h3 className="font-semibold text-[#111827] mb-4">{t('subscription.usageTitle')}</h3>

                <div className="space-y-4">
                  {/* Response usage */}
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-500">{t('subscription.responsesUsed')}</span>
                      <span className="font-medium text-gray-600">
                        {usage.responses_used} / {usage.responses_limit === -1 ? '\u221E' : usage.responses_limit}
                      </span>
                    </div>
                    {usage.responses_limit > 0 && (
                      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            usage.responses_used / usage.responses_limit > 0.8
                              ? 'bg-red-500'
                              : 'bg-[#6c8aff]'
                          }`}
                          style={{ width: `${Math.min((usage.responses_used / usage.responses_limit) * 100, 100)}%` }}
                        />
                      </div>
                    )}
                    {usage.responses_limit > 0 && usage.responses_used >= usage.responses_limit && (
                      <p className="text-xs text-red-400 mt-1">
                        {t('subscription.limitReached')}{' '}
                        <Link href="/pricing" className="underline font-medium text-[#5b7eff] hover:text-[#6c8aff]">{t('subscription.upgradeNow')}</Link>
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Plan comparison link */}
            {!isPaid && (
              <div className="text-center">
                <Link href="/pricing" className="text-[#5b7eff] hover:text-[#6c8aff] text-sm font-medium">
                  {t('subscription.comparePlans')} &rarr;
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
