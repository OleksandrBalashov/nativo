'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useTranslation } from '@/lib/i18n';
import { AdminTableSkeleton } from '@/components/ui/skeleton';
import { Download } from 'lucide-react';

// ---------- Types ----------

interface SummaryStats {
  totalBookings: number;
  completedBookings: number;
  totalRevenue: number;
  averageBookingValue: number;
}

interface MonthlyRevenue {
  label: string;
  revenue: number;
}

interface TopEarner {
  provider_id: string;
  title: string;
  totalRevenue: number;
  bookingsCount: number;
}

interface StatusBreakdown {
  status: string;
  count: number;
  label: string;
  color: string;
}

interface CategoryRevenue {
  category: string;
  revenue: number;
  count: number;
}

type Period = 'week' | 'month' | 'quarter' | 'year';

interface BookingRow {
  id: string;
  provider_id: string;
  status: string;
  total_price: number | null;
  created_at: string;
  providers: {
    id: string;
    title: string;
    category_id: number;
  } | null;
}

interface CategoryRow {
  id: number;
  name_uk: string;
  slug: string;
}

// ---------- Helpers ----------

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
  }).format(amount);
}

function getStartDate(period: Period): Date {
  const now = new Date();
  switch (period) {
    case 'week':
      return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    case 'month':
      return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    case 'quarter':
      return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    case 'year':
      return new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
  }
}

// ---------- Component ----------

export default function AdminFinancePage() {
  const router = useRouter();
  const supabase = createClient();
  const { t } = useTranslation();

  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [period, setPeriod] = useState<Period>('month');

  const [summary, setSummary] = useState<SummaryStats | null>(null);
  const [monthlyRevenue, setMonthlyRevenue] = useState<MonthlyRevenue[]>([]);
  const [topEarners, setTopEarners] = useState<TopEarner[]>([]);
  const [statusBreakdown, setStatusBreakdown] = useState<StatusBreakdown[]>([]);
  const [categoryRevenue, setCategoryRevenue] = useState<CategoryRevenue[]>([]);
  const [isExporting, setIsExporting] = useState(false);

  const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
    pending: { label: t('admin.finance.statusPending'), color: '#F59E0B' },
    confirmed: { label: t('admin.finance.statusConfirmed'), color: '#6c8aff' },
    completed: { label: t('admin.finance.statusCompleted'), color: '#22c55e' },
    cancelled: { label: t('admin.finance.statusCancelled'), color: '#EF4444' },
  };

  const PERIOD_LABELS: Record<Period, string> = {
    week: t('admin.finance.week'),
    month: t('admin.finance.month'),
    quarter: t('admin.finance.quarter'),
    year: t('admin.finance.year'),
  };

  // --- Admin check ---

  useEffect(() => {
    const checkAdmin = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/login'); return; }
      const { data: userProfile } = await (supabase as any).from('users').select('is_admin').eq('id', user.id).single();
      if (!userProfile?.is_admin) { router.push('/'); return; }
      setIsAdmin(true);
      setIsLoading(false);
    };
    checkAdmin();
  }, []);

  // --- Data loading ---

  const loadFinanceData = useCallback(async () => {
    const startDate = getStartDate(period);

    const [bookingsRes, categoriesRes] = await Promise.all([
      supabase
        .from('bookings')
        .select('id, provider_id, status, total_price, created_at, providers(id, title, category_id)')
        .gte('created_at', startDate.toISOString())
        .order('created_at'),
      supabase
        .from('categories')
        .select('id, name_uk, slug'),
    ]);

    const bookings = (bookingsRes.data || []) as unknown as BookingRow[];
    const categories = (categoriesRes.data || []) as CategoryRow[];

    const totalBookings = bookings.length;
    const completedBookings = bookings.filter(b => b.status === 'completed').length;
    const totalRevenue = bookings.filter(b => b.status === 'completed').reduce((sum, b) => sum + (b.total_price || 0), 0);
    const averageBookingValue = completedBookings > 0 ? totalRevenue / completedBookings : 0;

    setSummary({ totalBookings, completedBookings, totalRevenue, averageBookingValue });

    const revenueByPeriod: Record<string, number> = {};
    bookings.filter(b => b.status === 'completed').forEach(b => {
      const date = new Date(b.created_at);
      let key: string;
      if (period === 'week') { key = date.toLocaleDateString('uk-UA', { weekday: 'short', day: 'numeric' }); }
      else if (period === 'month') { key = date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' }); }
      else if (period === 'quarter') { key = date.toLocaleDateString('uk-UA', { month: 'short' }); }
      else { key = date.toLocaleDateString('uk-UA', { month: 'short', year: '2-digit' }); }
      revenueByPeriod[key] = (revenueByPeriod[key] || 0) + (b.total_price || 0);
    });
    setMonthlyRevenue(Object.entries(revenueByPeriod).map(([label, revenue]) => ({ label, revenue })));

    const earnerMap: Record<string, TopEarner> = {};
    bookings.filter(b => b.status === 'completed' && b.providers).forEach(b => {
      const pid = b.provider_id;
      if (!earnerMap[pid]) {
        earnerMap[pid] = { provider_id: pid, title: b.providers?.title || t('admin.analytics.notSpecified'), totalRevenue: 0, bookingsCount: 0 };
      }
      earnerMap[pid].totalRevenue += b.total_price || 0;
      earnerMap[pid].bookingsCount += 1;
    });
    setTopEarners(Object.values(earnerMap).sort((a, b) => b.totalRevenue - a.totalRevenue).slice(0, 10));

    const statusMap: Record<string, number> = {};
    bookings.forEach(b => { statusMap[b.status] = (statusMap[b.status] || 0) + 1; });
    setStatusBreakdown(
      Object.entries(statusMap).map(([status, count]) => ({
        status, count,
        label: STATUS_CONFIG[status]?.label || status,
        color: STATUS_CONFIG[status]?.color || '#6b7280',
      }))
    );

    const catMap: Record<number, { revenue: number; count: number }> = {};
    bookings.filter(b => b.status === 'completed' && b.providers).forEach(b => {
      const catId = b.providers!.category_id;
      if (!catMap[catId]) catMap[catId] = { revenue: 0, count: 0 };
      catMap[catId].revenue += b.total_price || 0;
      catMap[catId].count += 1;
    });
    setCategoryRevenue(
      Object.entries(catMap).map(([catIdStr, data]) => {
        const catId = Number(catIdStr);
        const cat = categories.find(c => c.id === catId);
        return { category: cat?.name_uk || t('admin.analytics.other'), revenue: data.revenue, count: data.count };
      }).sort((a, b) => b.revenue - a.revenue)
    );
  }, [period, supabase, t, STATUS_CONFIG]);

  useEffect(() => {
    if (isAdmin) { loadFinanceData(); }
  }, [isAdmin, period, loadFinanceData]);

  // --- CSV export ---

  const exportCSV = async () => {
    setIsExporting(true);
    try {
      const startDate = getStartDate(period);
      const { data: bookings } = await supabase
        .from('bookings')
        .select('id, provider_id, user_id, booking_date, status, total_price, service_description, created_at, providers(title)')
        .gte('created_at', startDate.toISOString())
        .order('created_at');

      if (!bookings || bookings.length === 0) {
        alert(t('admin.finance.noDataForExport'));
        setIsExporting(false);
        return;
      }

      const headers = ['ID', t('admin.finance.provider'), t('bookings.date'), t('bookings.status'), `${t('bookings.price')} (€)`, t('bookings.service'), t('admin.analytics.notSpecified')];
      const rows = (bookings as unknown as Array<{
        id: string; booking_date: string; status: string; total_price: number | null;
        service_description: string | null; created_at: string; providers: { title: string } | null;
      }>).map(b => [
        b.id,
        (b.providers as { title: string } | null)?.title || '',
        b.booking_date,
        STATUS_CONFIG[b.status]?.label || b.status,
        b.total_price?.toFixed(2) || '0.00',
        (b.service_description || '').replace(/"/g, '""'),
        new Date(b.created_at).toLocaleDateString('uk-UA'),
      ]);

      const csv = [headers.join(','), ...rows.map(r => r.map(cell => `"${cell}"`).join(','))].join('\n');
      const BOM = '\uFEFF';
      const blob = new Blob([BOM + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nativo-finance-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      alert(t('admin.finance.exportError'));
    }
    setIsExporting(false);
  };

  const maxVal = (arr: number[]) => Math.max(...arr, 1);

  if (isLoading) { return <AdminTableSkeleton />; }
  if (!isAdmin) return null;

  const totalStatusCount = statusBreakdown.reduce((s, item) => s + item.count, 0);

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.06)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <Link href="/admin" className="text-[#6c8aff] hover:text-[#5b7eff] mb-4 inline-block text-sm">
                &larr; {t('admin.backToPanel')}
              </Link>
              <div className="flex items-center gap-3 mb-4">
                <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-orange-50 text-orange-600 text-sm font-medium border border-orange-200">
                  Admin
                </span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold text-[#111827] tracking-tight">{t('admin.finance.title')}</h1>
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(PERIOD_LABELS) as Period[]).map(p => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium border transition-colors ${
                    period === p
                      ? 'bg-blue-50 text-[#6c8aff] border-[#6c8aff]/20'
                      : 'bg-white text-gray-500 border-gray-200 hover:text-[#111827]'
                  }`}
                >
                  {PERIOD_LABELS[p]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-5 text-center">
            <div className="text-3xl font-bold text-[#111827]">{summary?.totalBookings || 0}</div>
            <div className="text-sm text-gray-500 mt-1">{t('admin.finance.totalBookings')}</div>
          </div>

          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-5 text-center">
            <div className="text-3xl font-bold text-[#22c55e]">{summary?.completedBookings || 0}</div>
            <div className="text-sm text-gray-500 mt-1">{t('admin.finance.completed')}</div>
          </div>

          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-5 text-center">
            <div className="text-3xl font-bold text-[#22c55e]">{formatCurrency(summary?.totalRevenue || 0)}</div>
            <div className="text-sm text-gray-500 mt-1">{t('admin.finance.revenue')}</div>
          </div>

          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-5 text-center">
            <div className="text-3xl font-bold text-[#6c8aff]">{formatCurrency(summary?.averageBookingValue || 0)}</div>
            <div className="text-sm text-gray-500 mt-1">{t('admin.finance.avgCheck')}</div>
          </div>
        </div>

        {/* Revenue Chart */}
        <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl mb-8">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#111827]">{t('admin.finance.revenueByPeriod')}</h2>
            <button
              onClick={exportCSV}
              disabled={isExporting}
              className="flex items-center gap-2 px-4 py-2 bg-gray-50 border border-gray-200 text-gray-600 hover:text-[#111827] rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
            >
              <Download size={16} />
              {isExporting ? '...' : t('admin.finance.exportCSV')}
            </button>
          </div>
          <div className="p-6">
            {monthlyRevenue.length > 0 ? (
              <div className="h-72">
                <div className="flex items-end h-56 gap-2">
                  {monthlyRevenue.map((item, idx) => {
                    const max = maxVal(monthlyRevenue.map(d => d.revenue));
                    const height = (item.revenue / max) * 100;
                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center group relative">
                        <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-gray-50 border border-gray-200 text-[#111827] text-xs rounded-lg px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10">
                          {formatCurrency(item.revenue)}
                        </div>
                        <div className="text-xs text-gray-500 mb-1 truncate w-full text-center">{formatCurrency(item.revenue)}</div>
                        <div
                          className="w-full bg-[#22c55e] rounded-t transition-all hover:bg-[#22c55e]/80"
                          style={{ height: `${height}%`, minHeight: item.revenue > 0 ? '4px' : '0' }}
                        />
                        <div className="text-xs text-gray-500 mt-2 truncate w-full text-center">{item.label}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="text-gray-500 text-center py-12">{t('admin.finance.noDataForPeriod')}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Booking Status Breakdown */}
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-[#111827]">{t('admin.finance.bookingStatuses')}</h2>
            </div>
            <div className="p-6">
              {statusBreakdown.length > 0 ? (
                <div className="space-y-5">
                  <div className="w-full h-8 rounded-full overflow-hidden flex">
                    {statusBreakdown.map((item) => {
                      const pct = totalStatusCount > 0 ? (item.count / totalStatusCount) * 100 : 0;
                      return (
                        <div key={item.status} className="h-full transition-all relative group" style={{ width: `${pct}%`, backgroundColor: item.color, minWidth: item.count > 0 ? '4px' : '0' }} title={`${item.label}: ${item.count}`} />
                      );
                    })}
                  </div>
                  <div className="space-y-3">
                    {statusBreakdown.map((item) => {
                      const pct = totalStatusCount > 0 ? ((item.count / totalStatusCount) * 100).toFixed(1) : '0.0';
                      return (
                        <div key={item.status} className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                            <span className="text-sm text-gray-600">{item.label}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-medium text-[#111827]">{item.count}</span>
                            <span className="text-xs text-gray-500 w-12 text-right">{pct}%</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="text-gray-500 text-center py-8">{t('admin.finance.noData')}</p>
              )}
            </div>
          </div>

          {/* Category Revenue */}
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-[#111827]">{t('admin.finance.revenueByCategory')}</h2>
            </div>
            <div className="p-6">
              {categoryRevenue.length > 0 ? (
                <div className="space-y-3">
                  {categoryRevenue.map((item, idx) => {
                    const max = maxVal(categoryRevenue.map(d => d.revenue));
                    const width = (item.revenue / max) * 100;
                    return (
                      <div key={idx}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-gray-600 truncate">{item.category}</span>
                          <span className="text-gray-500 ml-2 whitespace-nowrap">{formatCurrency(item.revenue)} ({item.count})</span>
                        </div>
                        <div className="w-full bg-gray-50 rounded-full h-2">
                          <div className="bg-[#22c55e] h-2 rounded-full transition-all" style={{ width: `${width}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-gray-500 text-center py-8">{t('admin.finance.noData')}</p>
              )}
            </div>
          </div>
        </div>

        {/* Top Earners */}
        <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-[#111827]">{t('admin.finance.topProvidersByRevenue')}</h2>
          </div>
          {topEarners.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 text-gray-500 text-xs uppercase font-semibold tracking-wider">#</th>
                    <th className="text-left py-3 px-4 text-gray-500 text-xs uppercase font-semibold tracking-wider">{t('admin.finance.provider')}</th>
                    <th className="text-center py-3 px-4 text-gray-500 text-xs uppercase font-semibold tracking-wider">{t('admin.finance.bookings')}</th>
                    <th className="text-right py-3 px-4 text-gray-500 text-xs uppercase font-semibold tracking-wider">{t('admin.finance.revenue')}</th>
                    <th className="text-right py-3 px-4 text-gray-500 text-xs uppercase font-semibold tracking-wider">{t('admin.finance.avgCheckShort')}</th>
                  </tr>
                </thead>
                <tbody>
                  {topEarners.map((earner, idx) => (
                    <tr key={earner.provider_id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors duration-200">
                      <td className="py-3 px-4 text-sm text-[#111827]">{idx + 1}</td>
                      <td className="py-3 px-4">
                        <Link href={`/providers/${earner.provider_id}`} className="text-[#6c8aff] hover:text-[#5b7eff] text-sm">
                          {earner.title}
                        </Link>
                      </td>
                      <td className="py-3 px-4 text-center text-sm text-[#111827]">{earner.bookingsCount}</td>
                      <td className="py-3 px-4 text-right font-medium text-[#22c55e] text-sm">{formatCurrency(earner.totalRevenue)}</td>
                      <td className="py-3 px-4 text-right text-sm text-[#111827]">
                        {formatCurrency(earner.bookingsCount > 0 ? earner.totalRevenue / earner.bookingsCount : 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">{t('admin.finance.noDataForPeriod')}</p>
          )}
        </div>
      </div>
    </div>
  );
}
