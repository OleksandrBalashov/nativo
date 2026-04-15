'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useTranslation } from '@/lib/i18n';
import { AdminDashboardSkeleton } from '@/components/ui/skeleton';
import { DollarSign, FileText, Mail, Search, Sparkles } from 'lucide-react';

interface Stats {
  totalUsers: number;
  totalProviders: number;
  pendingVerifications: number;
  totalRequests: number;
  activeRequests: number;
}

export default function AdminPage() {
  const router = useRouter();
  const supabase = createClient();
  const { t } = useTranslation();
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    checkAdmin();
  }, []);

  const checkAdmin = async () => {
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();

      if (authError || !user) {
        router.push('/login');
        return;
      }

      const { data: userProfile } = await (supabase as any).from('users').select('is_admin').eq('id', user.id).single();
      if (!userProfile?.is_admin) {
        router.push('/');
        return;
      }

      setIsAdmin(true);
      await loadStats();
    } catch (err) {
      console.error('Admin page error:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const [usersRes, providersRes, pendingRes, requestsRes, activeRequestsRes] = await Promise.all([
        supabase.from('users').select('id', { count: 'exact', head: true }),
        supabase.from('providers').select('id', { count: 'exact', head: true }),
        supabase.from('providers').select('id', { count: 'exact', head: true }).eq('verification_status', 'pending'),
        supabase.from('requests').select('id', { count: 'exact', head: true }),
        supabase.from('requests').select('id', { count: 'exact', head: true }).eq('status', 'open'),
      ]);

      setStats({
        totalUsers: usersRes.count || 0,
        totalProviders: providersRes.count || 0,
        pendingVerifications: pendingRes.count || 0,
        totalRequests: requestsRes.count || 0,
        activeRequests: activeRequestsRes.count || 0,
      });
    } catch (err) {
      console.error('Stats loading error:', err);
    }
  };

  if (isLoading) {
    return <AdminDashboardSkeleton />;
  }

  if (!isAdmin) {
    return error ? (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-500 font-medium mb-2">Admin access error</p>
          <p className="text-gray-500 text-sm">{error}</p>
        </div>
      </div>
    ) : null;
  }

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.06)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-orange-50 text-orange-600 text-sm font-medium mb-4 border border-orange-200">
            Admin Panel
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#111827] tracking-tight">{t('admin.title')}</h1>
          <p className="text-gray-500 mt-2 text-lg">{t('admin.subtitle')}</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 mb-8">
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-5 text-center">
            <div className="text-3xl font-bold text-[#111827]">{stats?.totalUsers || 0}</div>
            <div className="text-sm text-gray-500 mt-1">{t('admin.stats.users')}</div>
          </div>

          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-5 text-center">
            <div className="text-3xl font-bold text-[#111827]">{stats?.totalProviders || 0}</div>
            <div className="text-sm text-gray-500 mt-1">{t('admin.stats.providers')}</div>
          </div>

          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-5 text-center">
            <div className="text-3xl font-bold text-[#f59e0b]">{stats?.pendingVerifications || 0}</div>
            <div className="text-sm text-gray-500 mt-1">{t('admin.stats.pendingVerifications')}</div>
          </div>

          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-5 text-center">
            <div className="text-3xl font-bold text-[#111827]">{stats?.totalRequests || 0}</div>
            <div className="text-sm text-gray-500 mt-1">{t('admin.stats.totalRequests')}</div>
          </div>

          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-5 text-center">
            <div className="text-3xl font-bold text-[#22c55e]">{stats?.activeRequests || 0}</div>
            <div className="text-sm text-gray-500 mt-1">{t('admin.stats.activeRequests')}</div>
          </div>
        </div>

        {/* Admin Sections */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Link href="/admin/verifications">
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 hover:shadow-glass-hover hover:border-white/80 hover:bg-white/88 transition-all cursor-pointer group">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-semibold text-[#111827] group-hover:text-[#6c8aff] transition-colors">{t('admin.sections.verifications')}</h2>
                {(stats?.pendingVerifications || 0) > 0 && (
                  <span className="px-2.5 py-0.5 text-xs font-medium bg-amber-50 text-[#f59e0b] rounded-full border border-amber-200">
                    {stats?.pendingVerifications}
                  </span>
                )}
              </div>
              <p className="text-gray-500 text-sm">{t('admin.sections.verificationsDesc')}</p>
            </div>
          </Link>

          <Link href="/admin/users">
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 hover:shadow-glass-hover hover:border-white/80 hover:bg-white/88 transition-all cursor-pointer group">
              <h2 className="text-lg font-semibold text-[#111827] mb-3 group-hover:text-[#6c8aff] transition-colors">{t('admin.sections.users')}</h2>
              <p className="text-gray-500 text-sm">{t('admin.sections.usersDesc')}</p>
            </div>
          </Link>

          <Link href="/admin/reports">
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 hover:shadow-glass-hover hover:border-white/80 hover:bg-white/88 transition-all cursor-pointer group">
              <h2 className="text-lg font-semibold text-[#111827] mb-3 group-hover:text-[#6c8aff] transition-colors">{t('admin.sections.reports')}</h2>
              <p className="text-gray-500 text-sm">{t('admin.sections.reportsDesc')}</p>
            </div>
          </Link>

          <Link href="/admin/categories">
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 hover:shadow-glass-hover hover:border-white/80 hover:bg-white/88 transition-all cursor-pointer group">
              <h2 className="text-lg font-semibold text-[#111827] mb-3 group-hover:text-[#6c8aff] transition-colors">{t('admin.sections.categories')}</h2>
              <p className="text-gray-500 text-sm">{t('admin.sections.categoriesDesc')}</p>
            </div>
          </Link>

          <Link href="/admin/analytics">
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 hover:shadow-glass-hover hover:border-white/80 hover:bg-white/88 transition-all cursor-pointer group">
              <h2 className="text-lg font-semibold text-[#111827] mb-3 group-hover:text-[#6c8aff] transition-colors">{t('admin.sections.analytics')}</h2>
              <p className="text-gray-500 text-sm">{t('admin.sections.analyticsDesc')}</p>
            </div>
          </Link>

          <Link href="/admin/finance">
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 hover:shadow-glass-hover hover:border-white/80 hover:bg-white/88 transition-all cursor-pointer group">
              <div className="flex items-center gap-2 mb-3">
                <DollarSign size={20} className="text-[#22c55e]" />
                <h2 className="text-lg font-semibold text-[#111827] group-hover:text-[#6c8aff] transition-colors">{t('admin.sections.finance')}</h2>
              </div>
              <p className="text-gray-500 text-sm">{t('admin.sections.financeDesc')}</p>
            </div>
          </Link>

          <Link href="/admin/settings">
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 hover:shadow-glass-hover hover:border-white/80 hover:bg-white/88 transition-all cursor-pointer group">
              <h2 className="text-lg font-semibold text-[#111827] mb-3 group-hover:text-[#6c8aff] transition-colors">{t('admin.sections.settings')}</h2>
              <p className="text-gray-500 text-sm">{t('admin.sections.settingsDesc')}</p>
            </div>
          </Link>

          <Link href="/admin/pages">
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 hover:shadow-glass-hover hover:border-white/80 hover:bg-white/88 transition-all cursor-pointer group">
              <div className="flex items-center gap-2 mb-3">
                <FileText size={20} className="text-[#6c8aff]" />
                <h2 className="text-lg font-semibold text-[#111827] group-hover:text-[#6c8aff] transition-colors">{t('admin.sections.pages')}</h2>
              </div>
              <p className="text-gray-500 text-sm">{t('admin.sections.pagesDesc')}</p>
            </div>
          </Link>

          <Link href="/admin/emails">
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 hover:shadow-glass-hover hover:border-white/80 hover:bg-white/88 transition-all cursor-pointer group">
              <div className="flex items-center gap-2 mb-3">
                <Mail size={20} className="text-[#6c8aff]" />
                <h2 className="text-lg font-semibold text-[#111827] group-hover:text-[#6c8aff] transition-colors">{t('admin.sections.emails')}</h2>
              </div>
              <p className="text-gray-500 text-sm">{t('admin.sections.emailsDesc')}</p>
            </div>
          </Link>

          <Link href="/admin/seo">
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 hover:shadow-glass-hover hover:border-white/80 hover:bg-white/88 transition-all cursor-pointer group">
              <div className="flex items-center gap-2 mb-3">
                <Search size={20} className="text-[#22c55e]" />
                <h2 className="text-lg font-semibold text-[#111827] group-hover:text-[#6c8aff] transition-colors">{t('admin.sections.seo')}</h2>
              </div>
              <p className="text-gray-500 text-sm">{t('admin.sections.seoDesc')}</p>
            </div>
          </Link>

          <Link href="/admin/settings#ai">
            <div className="bg-white border border-[#6c8aff]/20 shadow-sm rounded-2xl p-6 hover:shadow-md hover:border-[#6c8aff]/40 transition-all cursor-pointer group">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles size={20} className="text-[#6c8aff]" />
                <h2 className="text-lg font-semibold text-[#111827] group-hover:text-[#6c8aff] transition-colors">{t('admin.sections.ai')}</h2>
              </div>
              <p className="text-gray-500 text-sm">{t('admin.sections.aiDesc')}</p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}
