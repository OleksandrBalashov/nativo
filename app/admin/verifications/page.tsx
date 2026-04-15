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

interface OcrFieldScores {
  firstName: number;
  lastName: number;
  dob: number;
  passportNumber: number;
}

interface PendingVerification {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  title: string;
  verification_status: string;
  gewerbe_url: string | null;
  id_url: string | null;
  passport_photo_url: string | null;
  passport_first_name: string | null;
  passport_last_name: string | null;
  passport_dob: string | null;
  passport_number: string | null;
  ocr_match_score: number | null;
  ocr_field_scores: OcrFieldScores | null;
  verification_submitted_at: string;
  created_at: string;
}

function OcrScoreBadge({ score, t }: { score: number | null; t: (k: string) => string }) {
  if (score === null || score === undefined) {
    return <Badge variant="default" className="text-xs">{t('admin.verifications.ocrNotAvailable')}</Badge>;
  }
  if (score >= 80) {
    return <Badge variant="success" className="text-xs">OCR: {score}% — {t('admin.verifications.ocrHighMatch')}</Badge>;
  }
  if (score >= 50) {
    return <Badge variant="warning" className="text-xs">OCR: {score}% — {t('admin.verifications.ocrMediumMatch')}</Badge>;
  }
  return <Badge variant="danger" className="text-xs">OCR: {score}% — {t('admin.verifications.ocrLowMatch')}</Badge>;
}

function FieldScoreCell({ score }: { score: number | undefined }) {
  if (score === undefined || score === null) return <span className="text-gray-500">—</span>;
  const color = score >= 80 ? 'text-emerald-400' : score >= 50 ? 'text-amber-400' : 'text-red-400';
  return <span className={`font-medium ${color}`}>{score}%</span>;
}

export default function VerificationsPage() {
  const router = useRouter();
  const supabase = createClient();
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(true);
  const [verifications, setVerifications] = useState<PendingVerification[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<PendingVerification | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    checkAdminAndLoad();
  }, []);

  const checkAdminAndLoad = async () => {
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

    await loadVerifications();
    setIsLoading(false);
  };

  const loadVerifications = async () => {
    const { data, error } = await supabase
      .from('providers')
      .select(`
        id,
        user_id,
        title,
        verification_status,
        gewerbe_url,
        id_url,
        passport_photo_url,
        passport_first_name,
        passport_last_name,
        passport_dob,
        passport_number,
        ocr_match_score,
        ocr_field_scores,
        verification_submitted_at,
        created_at,
        users!providers_user_id_fkey (
          email,
          full_name
        )
      `)
      .eq('verification_status', 'pending')
      .order('verification_submitted_at', { ascending: true });

    if (error) {
      console.error('Error loading verifications:', error);
      return;
    }

    const formatted = data?.map((p: any) => ({
      ...p,
      email: p.users?.email || '',
      full_name: p.users?.full_name || '',
    })) || [];

    setVerifications(formatted);
  };

  const handleApprove = async (providerId: string) => {
    setProcessing(true);

    try {
      const response = await fetch('/api/admin/verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId,
          status: 'approved',
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to approve');
      }

      await loadVerifications();
      setSelectedProvider(null);
    } catch (error) {
      console.error('Error approving:', error);
      alert(t('admin.verifications.errorApproving'));
    }

    setProcessing(false);
  };

  const handleReject = async (providerId: string) => {
    if (!rejectionReason.trim()) {
      alert(t('admin.verifications.specifyReason'));
      return;
    }

    setProcessing(true);

    try {
      const response = await fetch('/api/admin/verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId,
          status: 'rejected',
          reason: rejectionReason,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to reject');
      }

      await loadVerifications();
      setSelectedProvider(null);
      setRejectionReason('');
    } catch (error) {
      console.error('Error rejecting:', error);
      alert(t('admin.verifications.errorRejecting'));
    }

    setProcessing(false);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('uk-UA', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (isLoading) {
    return <AdminTableSkeleton />;
  }

  return (
    <div className="min-h-screen">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="mb-8">
        <Link href="/admin" className="text-[#6c8aff] hover:text-[#5b7eff] mb-4 inline-block text-sm">
          &larr; {t('admin.backToPanel')}
        </Link>
        <h1 className="text-3xl font-bold text-[#111827]">{t('admin.verifications.title')}</h1>
        <p className="text-gray-500 mt-2">
          {t('admin.verifications.pendingCount', { count: verifications.length })}
        </p>
      </div>

      {verifications.length === 0 ? (
        <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl py-12 text-center">
            <div className="text-6xl mb-4">✅</div>
            <h3 className="text-xl font-semibold text-[#111827] mb-2">
              {t('admin.verifications.noPending')}
            </h3>
            <p className="text-gray-500">
              {t('admin.verifications.allProcessed')}
            </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Verifications List */}
          <div className="space-y-4">
            {verifications.map((v) => (
              <div
                key={v.id}
                className={`bg-white border rounded-2xl p-6 cursor-pointer transition-all ${
                  selectedProvider?.id === v.id ? 'ring-2 ring-[#6c8aff] border-[#6c8aff]/30' : 'border-gray-200 hover:border-gray-300'
                }`}
                onClick={() => setSelectedProvider(v)}
              >
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold text-[#111827]">{v.full_name}</h3>
                      <p className="text-sm text-gray-500">{v.email}</p>
                      <p className="text-sm text-gray-500 mt-1">{v.title}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge variant="warning">{t('admin.verifications.onReview')}</Badge>
                      <OcrScoreBadge score={v.ocr_match_score} t={t} />
                    </div>
                  </div>
                  <div className="mt-4 flex gap-4 text-sm text-gray-500">
                    <span>📄 {v.gewerbe_url ? t('admin.verifications.hasGewerbe') : t('admin.verifications.noGewerbe')}</span>
                    <span>🪪 {v.passport_photo_url ? t('admin.verifications.hasPassport') : t('admin.verifications.noPassport')}</span>
                  </div>
                  {v.passport_first_name && (
                    <p className="mt-1 text-xs text-gray-500">
                      {v.passport_first_name} {v.passport_last_name}
                    </p>
                  )}
                  <div className="mt-2 text-xs text-gray-500">
                    {t('admin.verifications.submitted')}: {formatDate(v.verification_submitted_at)}
                  </div>
              </div>
            ))}
          </div>

          {/* Document Review Panel */}
          {selectedProvider && (
            <div className="lg:sticky lg:top-4">
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl">
                <div className="px-6 py-4 border-b border-gray-200">
                  <h2 className="text-xl font-semibold text-[#111827]">{t('admin.verifications.reviewDocuments')}</h2>
                  <p className="text-gray-500">{selectedProvider.full_name}</p>
                </div>
                <div className="p-6 space-y-6">
                  {/* Gewerbeschein */}
                  <div>
                    <h3 className="font-medium text-[#111827] mb-2">{t('admin.verifications.gewerbeschein')}</h3>
                    {selectedProvider.gewerbe_url ? (
                      <a
                        href={selectedProvider.gewerbe_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block"
                      >
                        <div className="border border-gray-200 rounded-lg overflow-hidden hover:border-[#6c8aff]/30 transition-colors">
                          {selectedProvider.gewerbe_url.includes('.pdf') ? (
                            <div className="bg-gray-50 p-8 text-center">
                              <span className="text-4xl">📄</span>
                              <p className="text-sm text-gray-500 mt-2">{t('admin.verifications.pdfDocument')}</p>
                              <p className="text-[#6c8aff] text-sm mt-1">{t('admin.verifications.clickToView')}</p>
                            </div>
                          ) : (
                            <img
                              src={selectedProvider.gewerbe_url}
                              alt="Gewerbeschein"
                              className="w-full h-48 object-cover"
                            />
                          )}
                        </div>
                      </a>
                    ) : (
                      <div className="bg-gray-50 rounded-lg p-4 text-center text-gray-500">
                        {t('admin.verifications.notUploaded')}
                      </div>
                    )}
                  </div>

                  {/* Passport Photo */}
                  <div>
                    <h3 className="font-medium text-[#111827] mb-2">{t('admin.verifications.passportPhoto')}</h3>
                    {selectedProvider.passport_photo_url ? (
                      <a
                        href={selectedProvider.passport_photo_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block"
                      >
                        <div className="border border-gray-200 rounded-lg overflow-hidden hover:border-[#6c8aff]/30 transition-colors">
                          <img
                            src={selectedProvider.passport_photo_url}
                            alt="Passport"
                            className="w-full h-48 object-cover"
                          />
                        </div>
                      </a>
                    ) : (
                      <div className="bg-gray-50 rounded-lg p-4 text-center text-gray-500">
                        {t('admin.verifications.notUploaded')}
                      </div>
                    )}
                  </div>

                  {/* Passport Data + OCR Scores */}
                  {selectedProvider.passport_first_name && (
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="font-medium text-[#111827]">{t('admin.verifications.passportData')}</h3>
                        <OcrScoreBadge score={selectedProvider.ocr_match_score} t={t} />
                      </div>
                      <div className="bg-gray-50 rounded-lg overflow-hidden">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-gray-200">
                              <th className="text-left p-3 text-gray-500 font-normal">{t('admin.verifications.fieldScore')}</th>
                              <th className="text-left p-3 text-gray-500 font-normal">{t('admin.verifications.enteredValue')}</th>
                              <th className="text-right p-3 text-gray-500 font-normal">OCR</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr className="border-b border-gray-200">
                              <td className="p-3 text-gray-500">{t('admin.verifications.firstName')}</td>
                              <td className="p-3 font-medium text-[#111827]">{selectedProvider.passport_first_name}</td>
                              <td className="p-3 text-right"><FieldScoreCell score={selectedProvider.ocr_field_scores?.firstName} /></td>
                            </tr>
                            <tr className="border-b border-gray-200">
                              <td className="p-3 text-gray-500">{t('admin.verifications.lastName')}</td>
                              <td className="p-3 font-medium text-[#111827]">{selectedProvider.passport_last_name}</td>
                              <td className="p-3 text-right"><FieldScoreCell score={selectedProvider.ocr_field_scores?.lastName} /></td>
                            </tr>
                            <tr className="border-b border-gray-200">
                              <td className="p-3 text-gray-500">{t('admin.verifications.dateOfBirth')}</td>
                              <td className="p-3 font-medium text-[#111827]">
                                {selectedProvider.passport_dob
                                  ? new Date(selectedProvider.passport_dob).toLocaleDateString('uk-UA')
                                  : '—'}
                              </td>
                              <td className="p-3 text-right"><FieldScoreCell score={selectedProvider.ocr_field_scores?.dob} /></td>
                            </tr>
                            <tr>
                              <td className="p-3 text-gray-500">{t('admin.verifications.passportNumber')}</td>
                              <td className="p-3 font-medium text-[#111827]">{selectedProvider.passport_number}</td>
                              <td className="p-3 text-right"><FieldScoreCell score={selectedProvider.ocr_field_scores?.passportNumber} /></td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Rejection Reason */}
                  <div>
                    <Textarea
                      label={t('admin.verifications.rejectionReason')}
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder={t('admin.verifications.rejectionPlaceholder')}
                      rows={3}
                    />
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-4">
                    <button
                      onClick={() => handleApprove(selectedProvider.id)}
                      disabled={processing}
                      className="flex-1 px-5 py-2.5 bg-[#22c55e] hover:bg-[#22c55e]/80 text-white rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
                    >
                      {t('admin.verifications.approve')}
                    </button>
                    <button
                      onClick={() => handleReject(selectedProvider.id)}
                      disabled={processing}
                      className="flex-1 px-5 py-2.5 border border-red-500/30 text-red-400 hover:bg-red-500/10 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
                    >
                      {t('admin.verifications.reject')}
                    </button>
                  </div>

                  <Link
                    href={`/providers/${selectedProvider.id}`}
                    target="_blank"
                    className="block text-center text-[#6c8aff] text-sm hover:text-[#5b7eff]"
                  >
                    {t('admin.verifications.viewProfile')}
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
    </div>
  );
}
