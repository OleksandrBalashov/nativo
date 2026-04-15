'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useTranslation } from '@/lib/i18n';
import { AnalyticsSkeleton } from '@/components/ui/skeleton';

interface AnalyticsData {
  userGrowth: { date: string; count: number }[];
  requestsByCategory: { category: string; count: number }[];
  providersByCity: { city: string; count: number }[];
  requestsTimeline: { date: string; open: number; completed: number }[];
  reviewsDistribution: { rating: number; count: number }[];
  topProviders: { id: string; title: string; reviews_count: number; rating: number }[];
}

export default function AdminAnalyticsPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const supabase = createClient();
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [period, setPeriod] = useState<'week' | 'month' | 'year'>('month');

  useEffect(() => {
    checkAdmin();
  }, []);

  useEffect(() => {
    if (isAdmin) {
      loadAnalytics();
    }
  }, [isAdmin, period]);

  const checkAdmin = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push('/login');
      return;
    }

    const { data: userProfile } = await (supabase as any).from('users').select('is_admin').eq('id', user.id).single();
    if (!userProfile?.is_admin) {
      router.push('/');
      return;
    }

    setIsAdmin(true);
    setIsLoading(false);
  };

  const loadAnalytics = async () => {
    const now = new Date();
    let startDate: Date;

    switch (period) {
      case 'week':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case 'month':
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case 'year':
        startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
        break;
    }

    const [usersRes, requestsRes, providersRes, reviewsRes, topProvidersRes, categoriesRes] = await Promise.all([
      supabase
        .from('users')
        .select('created_at')
        .gte('created_at', startDate.toISOString())
        .order('created_at'),
      supabase
        .from('requests')
        .select('created_at, status, category')
        .gte('created_at', startDate.toISOString())
        .order('created_at'),
      supabase
        .from('providers')
        .select('city'),
      supabase
        .from('reviews')
        .select('rating')
        .gte('created_at', startDate.toISOString()),
      supabase
        .from('providers')
        .select('id, title, reviews_count, rating')
        .order('reviews_count', { ascending: false })
        .limit(10),
      supabase
        .from('categories')
        .select('name_uk, slug'),
    ]);

    const userGrowth = processTimelineData(usersRes.data || [], period);
    const requestsByCategory = processRequestsByCategory(requestsRes.data || [], categoriesRes.data || []);
    const providersByCity = processProvidersByCity(providersRes.data || []);
    const requestsTimeline = processRequestsTimeline(requestsRes.data || [], period);
    const reviewsDistribution = processReviewsDistribution(reviewsRes.data || []);

    setData({
      userGrowth,
      requestsByCategory,
      providersByCity,
      requestsTimeline,
      reviewsDistribution,
      topProviders: topProvidersRes.data || [],
    });
  };

  const processTimelineData = (data: { created_at: string }[], period: string) => {
    const grouped: { [key: string]: number } = {};

    data.forEach(item => {
      const date = new Date(item.created_at);
      let key: string;

      if (period === 'week') {
        key = date.toLocaleDateString('uk-UA', { weekday: 'short', day: 'numeric' });
      } else if (period === 'month') {
        key = date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' });
      } else {
        key = date.toLocaleDateString('uk-UA', { month: 'short' });
      }

      grouped[key] = (grouped[key] || 0) + 1;
    });

    return Object.entries(grouped).map(([date, count]) => ({ date, count }));
  };

  const processRequestsByCategory = (requests: { category: string }[], categories: { name_uk: string; slug: string }[]) => {
    const grouped: { [key: string]: number } = {};

    requests.forEach(item => {
      const cat = categories.find(c => c.slug === item.category);
      const name = cat?.name_uk || item.category || t('admin.analytics.other');
      grouped[name] = (grouped[name] || 0) + 1;
    });

    return Object.entries(grouped)
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  };

  const processProvidersByCity = (providers: { city: string }[]) => {
    const grouped: { [key: string]: number } = {};

    providers.forEach(item => {
      const city = item.city || t('admin.analytics.notSpecified');
      grouped[city] = (grouped[city] || 0) + 1;
    });

    return Object.entries(grouped)
      .map(([city, count]) => ({ city, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  };

  const processRequestsTimeline = (requests: { created_at: string; status: string }[], period: string) => {
    const grouped: { [key: string]: { open: number; completed: number } } = {};

    requests.forEach(item => {
      const date = new Date(item.created_at);
      let key: string;

      if (period === 'week') {
        key = date.toLocaleDateString('uk-UA', { weekday: 'short' });
      } else if (period === 'month') {
        key = date.toLocaleDateString('uk-UA', { day: 'numeric' });
      } else {
        key = date.toLocaleDateString('uk-UA', { month: 'short' });
      }

      if (!grouped[key]) grouped[key] = { open: 0, completed: 0 };

      if (item.status === 'completed') {
        grouped[key].completed++;
      } else {
        grouped[key].open++;
      }
    });

    return Object.entries(grouped).map(([date, counts]) => ({ date, ...counts }));
  };

  const processReviewsDistribution = (reviews: { rating: number }[]) => {
    const grouped: { [key: number]: number } = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

    reviews.forEach(item => {
      grouped[item.rating] = (grouped[item.rating] || 0) + 1;
    });

    return Object.entries(grouped).map(([rating, count]) => ({ rating: Number(rating), count }));
  };

  const maxValue = (arr: number[]) => Math.max(...arr, 1);

  if (isLoading) {
    return <AnalyticsSkeleton />;
  }

  if (!isAdmin) return null;

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.06)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <div className="flex items-center justify-between">
            <div>
              <Link href="/admin" className="text-[#6c8aff] hover:text-[#5b7eff] mb-4 inline-block text-sm">
                &larr; {t('admin.backToPanel')}
              </Link>
              <div className="flex items-center gap-3 mb-4">
                <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-orange-50 text-orange-600 text-sm font-medium border border-orange-200">
                  Admin
                </span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold text-[#111827] tracking-tight">{t('admin.analytics.title')}</h1>
            </div>

            <div className="flex gap-2">
              {(['week', 'month', 'year'] as const).map(p => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium border transition-colors ${
                    period === p
                      ? 'bg-blue-50 text-[#6c8aff] border-[#6c8aff]/20'
                      : 'bg-white text-gray-500 border-gray-200 hover:text-[#111827]'
                  }`}
                >
                  {t(`admin.analytics.${p}`)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {data && (
          <div className="space-y-6">
            {/* User Growth Chart */}
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl">
              <div className="px-6 py-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-[#111827]">{t('admin.analytics.userRegistration')}</h2>
              </div>
              <div className="p-6">
                {data.userGrowth.length > 0 ? (
                  <div className="h-64">
                    <div className="flex items-end h-48 gap-2">
                      {data.userGrowth.map((item, idx) => {
                        const max = maxValue(data.userGrowth.map(d => d.count));
                        const height = (item.count / max) * 100;
                        return (
                          <div key={idx} className="flex-1 flex flex-col items-center">
                            <div className="text-xs text-gray-500 mb-1">{item.count}</div>
                            <div
                              className="w-full bg-[#6c8aff] rounded-t transition-all"
                              style={{ height: `${height}%`, minHeight: item.count > 0 ? '4px' : '0' }}
                            />
                            <div className="text-xs text-gray-500 mt-2 truncate w-full text-center">
                              {item.date}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">{t('admin.analytics.noDataForPeriod')}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Requests by Category */}
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl">
                <div className="px-6 py-4 border-b border-gray-200">
                  <h2 className="text-lg font-semibold text-[#111827]">{t('admin.analytics.requestsByCategory')}</h2>
                </div>
                <div className="p-6">
                  {data.requestsByCategory.length > 0 ? (
                    <div className="space-y-3">
                      {data.requestsByCategory.map((item, idx) => {
                        const max = maxValue(data.requestsByCategory.map(d => d.count));
                        const width = (item.count / max) * 100;
                        return (
                          <div key={idx}>
                            <div className="flex justify-between text-sm mb-1">
                              <span className="text-[#111827] truncate">{item.category}</span>
                              <span className="text-gray-600 ml-2">{item.count}</span>
                            </div>
                            <div className="w-full bg-gray-50 rounded-full h-2">
                              <div
                                className="bg-[#22c55e] h-2 rounded-full transition-all"
                                style={{ width: `${width}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-gray-500 text-center py-8">{t('admin.analytics.noData')}</p>
                  )}
                </div>
              </div>

              {/* Providers by City */}
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl">
                <div className="px-6 py-4 border-b border-gray-200">
                  <h2 className="text-lg font-semibold text-[#111827]">{t('admin.analytics.providersByCities')}</h2>
                </div>
                <div className="p-6">
                  {data.providersByCity.length > 0 ? (
                    <div className="space-y-3">
                      {data.providersByCity.map((item, idx) => {
                        const max = maxValue(data.providersByCity.map(d => d.count));
                        const width = (item.count / max) * 100;
                        return (
                          <div key={idx}>
                            <div className="flex justify-between text-sm mb-1">
                              <span className="text-[#111827]">{item.city}</span>
                              <span className="text-gray-600">{item.count}</span>
                            </div>
                            <div className="w-full bg-gray-50 rounded-full h-2">
                              <div
                                className="bg-[#6c8aff] h-2 rounded-full transition-all"
                                style={{ width: `${width}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-gray-500 text-center py-8">{t('admin.analytics.noData')}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Reviews Distribution */}
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl">
              <div className="px-6 py-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-[#111827]">{t('admin.analytics.ratingsDistribution')}</h2>
              </div>
              <div className="p-6">
                <div className="flex items-end justify-center gap-8 h-48">
                  {data.reviewsDistribution.map((item) => {
                    const max = maxValue(data.reviewsDistribution.map(d => d.count));
                    const height = max > 0 ? (item.count / max) * 100 : 0;
                    return (
                      <div key={item.rating} className="flex flex-col items-center">
                        <div className="text-sm text-gray-500 mb-1">{item.count}</div>
                        <div
                          className="w-12 bg-[#f59e0b] rounded-t transition-all"
                          style={{ height: `${height}%`, minHeight: item.count > 0 ? '4px' : '0' }}
                        />
                        <div className="flex items-center gap-1 mt-2">
                          <span className="text-lg">{'⭐'.repeat(item.rating)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Top Providers */}
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl">
              <div className="px-6 py-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-[#111827]">{t('admin.analytics.topProviders')}</h2>
              </div>
              <div className="p-0">
                {data.topProviders.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-gray-200">
                          <th className="text-left py-3 px-4 text-gray-500 text-xs uppercase font-semibold tracking-wider">#</th>
                          <th className="text-left py-3 px-4 text-gray-500 text-xs uppercase font-semibold tracking-wider">{t('admin.analytics.name')}</th>
                          <th className="text-center py-3 px-4 text-gray-500 text-xs uppercase font-semibold tracking-wider">{t('admin.analytics.reviews')}</th>
                          <th className="text-center py-3 px-4 text-gray-500 text-xs uppercase font-semibold tracking-wider">{t('admin.analytics.rating')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.topProviders.map((provider, idx) => (
                          <tr key={provider.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors duration-200">
                            <td className="py-3 px-4 text-sm text-[#111827]">{idx + 1}</td>
                            <td className="py-3 px-4">
                              <Link
                                href={`/providers/${provider.id}`}
                                className="text-[#6c8aff] hover:text-[#5b7eff] text-sm"
                              >
                                {provider.title}
                              </Link>
                            </td>
                            <td className="py-3 px-4 text-center text-sm text-[#111827]">{provider.reviews_count || 0}</td>
                            <td className="py-3 px-4 text-center text-sm text-[#111827]">
                              <span className="inline-flex items-center gap-1">
                                ⭐ {provider.rating?.toFixed(1) || '-'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">{t('admin.analytics.noProviders')}</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
