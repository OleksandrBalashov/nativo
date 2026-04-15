'use client';

import { useState } from 'react';
import { useTranslation } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
import { Check, X as XIcon, Loader2 } from 'lucide-react';

const plans = [
  {
    id: 'free',
    badge: null,
    popular: false,
    features: {
      responses: 5,
      photos: 5,
      cities: 1,
      analytics: 'basic',
      badge: false,
      video: false,
      templates: false,
      priority: false,
    },
  },
  {
    id: 'pro',
    badge: 'Pro',
    popular: true,
    features: {
      responses: -1,
      photos: 20,
      cities: 3,
      analytics: 'advanced',
      badge: true,
      video: true,
      templates: true,
      priority: false,
    },
  },
  {
    id: 'business',
    badge: 'Business',
    popular: false,
    features: {
      responses: -1,
      photos: -1,
      cities: -1,
      analytics: 'full',
      badge: true,
      video: true,
      templates: true,
      priority: true,
    },
  },
];

const featureRows = [
  { key: 'profile', type: 'check' },
  { key: 'responses', type: 'value' },
  { key: 'photos', type: 'value' },
  { key: 'badge', type: 'check' },
  { key: 'analytics', type: 'value' },
  { key: 'cities', type: 'value' },
  { key: 'priority', type: 'check' },
  { key: 'video', type: 'check' },
  { key: 'templates', type: 'check' },
];

export default function PricingPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);

  const handleSubscribe = async (plan: string) => {
    if (plan === 'free') return;
    setLoading(plan);
    try {
      const res = await fetch('/api/stripe/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else if (res.status === 401) {
        router.push('/login?redirect=/pricing');
      }
    } catch {
      // Error handled silently
    } finally {
      setLoading(null);
    }
  };

  const formatValue = (key: string, value: number | string | boolean) => {
    if (typeof value === 'boolean') return value;
    if (value === -1) return t('subscription.unlimited');
    if (key === 'responses') return `${value}/${t('subscription.perMonth')}`;
    return value;
  };

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8 text-center">
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            {t('subscription.pricingTitle')}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">
            {t('subscription.pricingTitle')}
          </h1>
          <p className="text-gray-500 mt-2 text-lg max-w-2xl mx-auto">
            {t('subscription.pricingSubtitle')}
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Plans Grid */}
        <div className="grid gap-4 sm:gap-6 md:gap-8 md:grid-cols-3 mb-16">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`relative bg-white/75 backdrop-blur-xl rounded-2xl p-8 transition-all duration-500 ${
                plan.popular
                  ? 'gradient-border-light shadow-md glow-blue hover:shadow-lg hover:-translate-y-1'
                  : 'border border-white/65 shadow-glass hover:shadow-glass-hover hover:-translate-y-0.5'
              }`}
            >
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#6c8aff] text-white text-xs font-medium px-3 py-1 rounded-xl">
                  {t('subscription.popular')}
                </div>
              )}

              <div className="text-center mb-6">
                <h2 className="text-xl font-semibold text-[#111827] mb-2">
                  {t(`subscription.plans.${plan.id}.name`)}
                </h2>
                <div className="flex items-baseline justify-center gap-1">
                  <span className="text-4xl font-semibold text-[#111827]">
                    {t(`subscription.plans.${plan.id}.price`)}
                  </span>
                  {plan.id !== 'free' && (
                    <span className="text-gray-500">/{t('subscription.perMonth')}</span>
                  )}
                </div>
                <p className="text-sm text-gray-600 mt-2">
                  {t(`subscription.plans.${plan.id}.description`)}
                </p>
              </div>

              <ul className="space-y-3 mb-8">
                {featureRows.map((row) => {
                  const value = plan.features[row.key as keyof typeof plan.features];
                  const isIncluded = row.type === 'check' ? !!value : true;
                  return (
                    <li key={row.key} className="flex items-center gap-3 text-sm">
                      {isIncluded ? (
                        <Check size={20} className="text-[#22c55e] flex-shrink-0" />
                      ) : (
                        <XIcon size={20} className="text-[#d1d5db] flex-shrink-0" />
                      )}
                      <span className={isIncluded ? 'text-gray-600' : 'text-[#d1d5db]'}>
                        {t(`subscription.features.${row.key}`)}
                        {row.type === 'value' && typeof value !== 'boolean' && (
                          <span className="font-medium text-[#111827] ml-1">
                            -- {formatValue(row.key, value)}
                          </span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <button
                className={`w-full py-2.5 text-sm font-medium rounded-xl transition-colors ${
                  plan.popular
                    ? 'bg-[#6c8aff] hover:bg-[#5b7eff] text-white'
                    : plan.id === 'free'
                    ? 'bg-gray-100 text-gray-500 border border-gray-200 cursor-default'
                    : 'bg-gray-100 text-[#111827] border border-gray-200 hover:border-gray-300 hover:bg-gray-200'
                }`}
                onClick={() => handleSubscribe(plan.id)}
                disabled={loading === plan.id || plan.id === 'free'}
              >
                {loading === plan.id ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 size={16} className="animate-spin" />
                    {t('common.loading')}
                  </span>
                ) : plan.id === 'free' ? (
                  t('subscription.currentPlan')
                ) : (
                  t('subscription.subscribe')
                )}
              </button>
            </div>
          ))}
        </div>

        {/* Comparison Table - kept dark for contrast */}
        <div className="bg-white/75 backdrop-blur-xl rounded-2xl border border-white/65 shadow-glass overflow-hidden">
          <div className="p-6 border-b border-white/50">
            <h2 className="text-xl font-semibold text-gray-900">{t('subscription.compareTitle')}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/50">
                  <th className="text-left p-4 text-sm font-medium text-gray-500 w-1/3">
                    {t('subscription.feature')}
                  </th>
                  {plans.map((plan) => (
                    <th key={plan.id} className="p-4 text-center text-sm font-medium text-gray-900">
                      {t(`subscription.plans.${plan.id}.name`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {featureRows.map((row) => (
                  <tr key={row.key} className="border-b border-white/50">
                    <td className="p-4 text-sm text-gray-500">{t(`subscription.features.${row.key}`)}</td>
                    {plans.map((plan) => {
                      const value = plan.features[row.key as keyof typeof plan.features];
                      return (
                        <td key={plan.id} className="p-4 text-center text-sm">
                          {row.type === 'check' ? (
                            value ? (
                              <Check size={20} className="text-[#22c55e] mx-auto" />
                            ) : (
                              <span className="text-gray-600">--</span>
                            )
                          ) : (
                            <span className="font-medium text-gray-900">
                              {formatValue(row.key, value as number | string)}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Promoted Listings CTA */}
        <div className="mt-12 bg-[#f0f4ff] gradient-border-light shadow-sm p-8 text-center">
          <h3 className="text-2xl font-semibold text-[#111827] mb-3">{t('subscription.promotedTitle')}</h3>
          <p className="text-gray-600 mb-6 max-w-lg mx-auto">{t('subscription.promotedSubtitle')}</p>
          <div className="flex items-center justify-center gap-4 text-sm text-gray-600">
            <span>{t('subscription.promotedFrom')}</span>
            <span className="text-2xl font-semibold text-[#6c8aff]">5 €/{t('subscription.perWeek')}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
