'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/lib/i18n';
import { AdminTableSkeleton } from '@/components/ui/skeleton';
import { AlertTriangle } from 'lucide-react';

interface Report {
  id: string;
  reporter_id: string;
  reporter_email: string;
  reported_type: 'review' | 'provider' | 'user' | 'request';
  reported_id: string;
  reason: string;
  description: string;
  status: 'pending' | 'resolved' | 'dismissed';
  created_at: string;
  resolved_at?: string;
  admin_notes?: string;
  // Related data
  review?: { content: string; rating: number; provider_title?: string };
  provider?: { title: string; user_email?: string };
  reported_user?: { email: string; full_name: string };
}

export default function AdminReportsPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const supabase = createClient();
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [reports, setReports] = useState<Report[]>([]);
  const [filter, setFilter] = useState<'all' | 'pending' | 'resolved' | 'dismissed'>('pending');
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    checkAdmin();
  }, []);

  useEffect(() => {
    if (isAdmin) {
      loadReports();
    }
  }, [isAdmin, filter]);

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

  const loadReports = async () => {
    let query = (supabase as any)
      .from('reports')
      .select(`
        *,
        reporter:users!reports_reporter_id_fkey(email)
      `)
      .order('created_at', { ascending: false });

    if (filter !== 'all') {
      query = query.eq('status', filter);
    }

    const { data: reportsData, error } = await query;

    if (error) {
      console.error('Error loading reports:', error);
      // If table doesn't exist, show empty state
      setReports([]);
      return;
    }

    // Load related data for each report
    const enrichedReports = await Promise.all(
      (reportsData || []).map(async (report: any) => {
        const enriched: Report = {
          ...report,
          reporter_email: report.reporter?.email || t('admin.reports.unknownReporter'),
        };

        // Load related entity based on type
        if (report.reported_type === 'review') {
          const { data: review } = await supabase
            .from('reviews')
            .select('content, rating, provider:providers(title)')
            .eq('id', report.reported_id)
            .single() as { data: any };
          if (review) {
            enriched.review = {
              content: review.content,
              rating: review.rating,
              provider_title: review.provider?.title,
            };
          }
        } else if (report.reported_type === 'provider') {
          const { data: provider } = await supabase
            .from('providers')
            .select('title, user:users!providers_user_id_fkey(email)')
            .eq('id', report.reported_id)
            .single() as { data: any };
          if (provider) {
            enriched.provider = {
              title: provider.title,
              user_email: provider.user?.email,
            };
          }
        } else if (report.reported_type === 'user') {
          const { data: user } = await supabase
            .from('users')
            .select('email, full_name')
            .eq('id', report.reported_id)
            .single();
          if (user) {
            enriched.reported_user = user;
          }
        }

        return enriched;
      })
    );

    setReports(enrichedReports);
  };

  const handleResolve = async (action: 'resolved' | 'dismissed') => {
    if (!selectedReport) return;

    setProcessing(true);

    const { error } = await (supabase as any)
      .from('reports')
      .update({
        status: action,
        resolved_at: new Date().toISOString(),
        admin_notes: adminNotes,
      })
      .eq('id', selectedReport.id);

    if (error) {
      console.error('Error updating report:', error);
      alert(t('admin.reports.errorUpdating'));
    } else {
      // If resolved and it's a review report, optionally delete the review
      if (action === 'resolved' && selectedReport.reported_type === 'review') {
        const shouldDelete = window.confirm(t('admin.reports.deleteReview'));
        if (shouldDelete) {
          await supabase
            .from('reviews')
            .delete()
            .eq('id', selectedReport.reported_id);
        }
      }

      setSelectedReport(null);
      setAdminNotes('');
      loadReports();
    }

    setProcessing(false);
  };

  const getReportTypeBadge = (type: string) => {
    switch (type) {
      case 'review':
        return <Badge variant="info">{t('admin.reports.typeReview')}</Badge>;
      case 'provider':
        return <Badge variant="default">{t('admin.reports.typeProvider')}</Badge>;
      case 'user':
        return <Badge variant="default">{t('admin.reports.typeUser')}</Badge>;
      case 'request':
        return <Badge variant="info">{t('admin.reports.typeRequest')}</Badge>;
      default:
        return <Badge variant="default">{type}</Badge>;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="warning">{t('admin.reports.statusPending')}</Badge>;
      case 'resolved':
        return <Badge variant="success">{t('admin.reports.statusResolved')}</Badge>;
      case 'dismissed':
        return <Badge variant="default">{t('admin.reports.statusDismissed')}</Badge>;
      default:
        return <Badge variant="default">{status}</Badge>;
    }
  };

  if (isLoading) {
    return <AdminTableSkeleton />;
  }

  if (!isAdmin) return null;

  return (
    <div className="min-h-screen">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-8">
        <Link href="/admin" className="text-[#6c8aff] hover:text-[#5b7eff] mb-2 inline-block text-sm">
          &larr; {t('admin.backToPanel')}
        </Link>
        <h1 className="text-3xl font-bold text-[#111827]">{t('admin.reports.title')}</h1>
      </div>

      {/* Filters */}
      <div className="flex gap-2 mb-6">
        {(['all', 'pending', 'resolved', 'dismissed'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
              filter === f
                ? 'bg-[#6c8aff] text-white'
                : 'bg-gray-50 text-gray-600 border border-gray-200 hover:text-[#111827]'
            }`}
          >
            {t(`admin.reports.${f}`)}
          </button>
        ))}
      </div>

      {reports.length === 0 ? (
        <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl py-12 text-center">
            <p className="text-gray-500 text-lg">
              {filter === 'pending'
                ? t('admin.reports.noPendingReports')
                : t('admin.reports.noReportsForFilter')}
            </p>
        </div>
      ) : (
        <div className="space-y-4">
          {reports.map(report => (
            <div
              key={report.id}
              className={`bg-white border rounded-2xl p-6 cursor-pointer transition-all ${
                selectedReport?.id === report.id ? 'ring-2 ring-[#6c8aff] border-[#6c8aff]/30' : 'border-gray-200 hover:border-gray-300'
              }`}
              onClick={() => {
                setSelectedReport(report);
                setAdminNotes(report.admin_notes || '');
              }}
            >
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      {getReportTypeBadge(report.reported_type)}
                      {getStatusBadge(report.status)}
                      <span className="text-sm text-gray-500">
                        {new Date(report.created_at).toLocaleDateString('uk-UA')}
                      </span>
                    </div>

                    <div className="text-sm">
                      <span className="text-gray-500">{t('admin.reports.reporter')}</span>{' '}
                      <span className="text-[#111827]">{report.reporter_email}</span>
                    </div>

                    <div className="text-sm">
                      <span className="text-gray-500">{t('admin.reports.reason')}</span>{' '}
                      <span className="text-[#111827]">
                        {t(`admin.reports.reasons.${report.reason}`) || report.reason}
                      </span>
                    </div>

                    {report.description && (
                      <p className="text-gray-500 text-sm">{report.description}</p>
                    )}

                    {/* Show related entity info */}
                    {report.review && (
                      <div className="mt-2 p-3 bg-gray-50 rounded-lg">
                        <div className="text-sm text-gray-500 mb-1">
                          {t('admin.reports.reviewOn')} {report.review.provider_title}
                        </div>
                        <div className="text-sm text-gray-600">
                          {'⭐'.repeat(report.review.rating)} - {report.review.content}
                        </div>
                      </div>
                    )}

                    {report.provider && (
                      <div className="mt-2 p-3 bg-gray-50 rounded-lg">
                        <div className="text-sm text-gray-600">
                          {t('admin.reports.provider')} <strong className="text-[#111827]">{report.provider.title}</strong>
                          {report.provider.user_email && (
                            <span className="text-gray-500"> ({report.provider.user_email})</span>
                          )}
                        </div>
                      </div>
                    )}

                    {report.reported_user && (
                      <div className="mt-2 p-3 bg-gray-50 rounded-lg">
                        <div className="text-sm text-gray-600">
                          {t('admin.reports.user')} <strong className="text-[#111827]">{report.reported_user.full_name || t('admin.reports.noName')}</strong>
                          <span className="text-gray-500"> ({report.reported_user.email})</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {report.status === 'pending' && (
                    <div className="text-orange-500">
                      <AlertTriangle size={24} />
                    </div>
                  )}
                </div>
            </div>
          ))}
        </div>
      )}

      {/* Action Modal */}
      {selectedReport && selectedReport.status === 'pending' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl max-w-lg w-full mx-4">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-[#111827]">{t('admin.reports.modalTitle')}</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">
                  {t('admin.reports.adminNotes')}
                </label>
                <Textarea
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder={t('admin.reports.adminNotesPlaceholder')}
                  rows={3}
                />
              </div>

              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => {
                    setSelectedReport(null);
                    setAdminNotes('');
                  }}
                  className="px-4 py-2 text-gray-500 hover:text-[#111827] text-sm transition-colors"
                >
                  {t('admin.reports.cancel')}
                </button>
                <button
                  onClick={() => handleResolve('dismissed')}
                  disabled={processing}
                  className="px-5 py-2.5 bg-gray-50 border border-gray-200 text-gray-600 hover:text-[#111827] rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
                >
                  {t('admin.reports.dismiss')}
                </button>
                <button
                  onClick={() => handleResolve('resolved')}
                  disabled={processing}
                  className="px-5 py-2.5 bg-[#22c55e] hover:bg-[#22c55e]/80 text-white rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
                >
                  {processing ? t('admin.reports.processing') : t('admin.reports.resolve')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
    </div>
  );
}
