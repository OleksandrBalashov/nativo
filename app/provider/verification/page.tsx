'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ImageUpload } from '@/components/ui/image-upload';
import { Badge } from '@/components/ui/badge';
import { useTranslation } from '@/lib/i18n';
import { FormSkeleton } from '@/components/ui/skeleton';
import { COUNTRY_VERIFICATION } from '@/types';
import { Check, Clock } from 'lucide-react';

interface VerificationStatus {
  status: 'none' | 'pending' | 'approved' | 'rejected';
  gewerbe_url?: string | null;
  passport_photo_url?: string | null;
  passport_first_name?: string | null;
  passport_last_name?: string | null;
  passport_dob?: string | null;
  passport_number?: string | null;
  submitted_at?: string | null;
  reviewed_at?: string | null;
  rejection_reason?: string | null;
}

export default function VerificationPage() {
  const router = useRouter();
  const supabase = createClient();
  const { t } = useTranslation();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [userId, setUserId] = useState('');
  const [providerId, setProviderId] = useState('');
  const [providerCountry, setProviderCountry] = useState('DE');
  const [verification, setVerification] = useState<VerificationStatus>({ status: 'none' });
  const [gewerbeUrl, setGewerbeUrl] = useState('');
  const [verificationNumber, setVerificationNumber] = useState('');
  const [passportPhotoUrl, setPassportPhotoUrl] = useState('');
  const [passportFirstName, setPassportFirstName] = useState('');
  const [passportLastName, setPassportLastName] = useState('');
  const [passportDob, setPassportDob] = useState('');
  const [passportNumber, setPassportNumber] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    loadVerificationStatus();
  }, []);

  async function loadVerificationStatus() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login?redirect=/provider/verification');
        return;
      }
      setUserId(user.id);

      const { data: provider } = await (supabase as any)
        .from('providers')
        .select('id, country, is_verified, verification_status, verification_type, verification_number, gewerbe_url, id_url, passport_photo_url, passport_first_name, passport_last_name, passport_dob, passport_number, verification_submitted_at, verification_reviewed_at, verification_rejection_reason')
        .eq('user_id', user.id)
        .single();

      if (!provider) {
        router.push('/become-provider');
        return;
      }

      setProviderId(provider.id);
      setProviderCountry(provider.country || 'DE');
      setVerificationNumber(provider.verification_number || '');

      if (provider.is_verified) {
        setVerification({ status: 'approved' });
      } else if (provider.verification_status === 'pending') {
        setVerification({
          status: 'pending',
          gewerbe_url: provider.gewerbe_url,
          passport_photo_url: provider.passport_photo_url || provider.id_url,
          passport_first_name: provider.passport_first_name,
          passport_last_name: provider.passport_last_name,
          passport_dob: provider.passport_dob,
          passport_number: provider.passport_number,
          submitted_at: provider.verification_submitted_at,
        });
      } else if (provider.verification_status === 'rejected') {
        setVerification({
          status: 'rejected',
          rejection_reason: provider.verification_rejection_reason,
          reviewed_at: provider.verification_reviewed_at,
        });
      } else {
        setVerification({ status: 'none' });
      }

      setGewerbeUrl(provider.gewerbe_url || '');
      setPassportPhotoUrl(provider.passport_photo_url || provider.id_url || '');
      setPassportFirstName(provider.passport_first_name || '');
      setPassportLastName(provider.passport_last_name || '');
      setPassportDob(provider.passport_dob || '');
      setPassportNumber(provider.passport_number || '');
    } catch (err) {
      console.error('Error loading verification:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!passportPhotoUrl) {
      setError(t('verification.uploadError'));
      return;
    }

    if (!passportFirstName.trim() || !passportLastName.trim() || !passportDob || !passportNumber.trim()) {
      setError(t('verification.uploadError'));
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const response = await fetch('/api/provider/verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId,
          passportFirstName: passportFirstName.trim(),
          passportLastName: passportLastName.trim(),
          passportDob,
          passportNumber: passportNumber.trim(),
          passportPhotoUrl,
          gewerbeUrl: gewerbeUrl || null,
          verificationNumber: verificationNumber || null,
          verificationType: COUNTRY_VERIFICATION[providerCountry]?.type || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data.error === 'DUPLICATE_PASSPORT') {
          setError(t('verification.duplicatePassportError'));
        } else {
          setError(data.error || t('verification.submitError'));
        }
        return;
      }

      setVerification({
        status: 'pending',
        gewerbe_url: gewerbeUrl,
        passport_photo_url: passportPhotoUrl,
        passport_first_name: passportFirstName,
        passport_last_name: passportLastName,
        passport_dob: passportDob,
        passport_number: passportNumber,
        submitted_at: new Date().toISOString(),
      });
    } catch (err: any) {
      setError(err.message || t('verification.submitError'));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <FormSkeleton />;
  }

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8 text-center">
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            {t('verification.title')}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{t('verification.title')}</h1>
          <p className="text-gray-500 mt-2 text-lg">
            {t('verification.subtitle')}
          </p>
        </div>
      </div>

      <div className="min-h-[50vh]">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl">

            <div className="p-6">
              {/* Status Badge */}
              <div className="flex justify-center mb-6">
                {verification.status === 'approved' && (
                  <span className="text-base px-4 py-2 rounded-xl bg-emerald-500/10 text-emerald-400 font-medium">
                    {t('verification.statusApproved')}
                  </span>
                )}
                {verification.status === 'pending' && (
                  <span className="text-base px-4 py-2 rounded-xl bg-amber-500/10 text-amber-400 font-medium">
                    {t('verification.statusPending')}
                  </span>
                )}
                {verification.status === 'rejected' && (
                  <span className="text-base px-4 py-2 rounded-xl bg-red-500/10 text-red-400 font-medium">
                    {t('verification.statusRejected')}
                  </span>
                )}
              </div>

              {/* Approved state */}
              {verification.status === 'approved' && (
                <div className="text-center py-8">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-emerald-500/10 flex items-center justify-center">
                    <Check size={32} className="text-emerald-400" />
                  </div>
                  <p className="text-gray-500">
                    {t('verification.approvedText')}
                  </p>
                  <Button
                    onClick={() => router.push('/profile')}
                    className="mt-6 rounded-xl"
                  >
                    {t('verification.toProfile')}
                  </Button>
                </div>
              )}

              {/* Pending state */}
              {verification.status === 'pending' && (
                <div className="py-6">
                  <div className="text-center mb-6">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-amber-500/10 flex items-center justify-center">
                      <Clock size={32} className="text-amber-400" />
                    </div>
                    <p className="text-gray-500 mb-4">
                      {t('verification.pendingText')}
                    </p>
                    {verification.submitted_at && (
                      <p className="text-sm text-gray-500">
                        {t('verification.submittedAt')}: {new Date(verification.submitted_at).toLocaleDateString('uk-UA')}
                      </p>
                    )}
                  </div>

                  {/* Show submitted passport data */}
                  {verification.passport_first_name && (
                    <div className="bg-gray-50 rounded-xl p-4 mt-4 border border-gray-200">
                      <h3 className="font-medium text-[#111827] mb-3">{t('verification.submittedPassportData')}</h3>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <span className="text-gray-500">{t('verification.passportFirstName')}:</span>
                          <p className="font-medium text-[#111827]">{verification.passport_first_name}</p>
                        </div>
                        <div>
                          <span className="text-gray-500">{t('verification.passportLastName')}:</span>
                          <p className="font-medium text-[#111827]">{verification.passport_last_name}</p>
                        </div>
                        <div>
                          <span className="text-gray-500">{t('verification.passportDob')}:</span>
                          <p className="font-medium text-[#111827]">{verification.passport_dob ? new Date(verification.passport_dob).toLocaleDateString('uk-UA') : '-'}</p>
                        </div>
                        <div>
                          <span className="text-gray-500">{t('verification.passportNumber')}:</span>
                          <p className="font-medium text-[#111827]">{verification.passport_number}</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Rejected state */}
              {verification.status === 'rejected' && (
                <div className="mb-6">
                  <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl mb-4">
                    <p className="text-sm text-red-400">
                      <strong>{t('verification.rejectionReason')}:</strong>{' '}
                      {verification.rejection_reason || t('verification.defaultRejection')}
                    </p>
                  </div>
                  <p className="text-gray-500 text-center">
                    {t('verification.resubmitText')}
                  </p>
                </div>
              )}

              {/* Upload form */}
              {(verification.status === 'none' || verification.status === 'rejected') && (
                <form onSubmit={handleSubmit} className="space-y-6">
                  {error && (
                    <div className="p-3 bg-red-500/10 text-red-400 rounded-xl text-sm">
                      {error}
                    </div>
                  )}

                  {/* Country-specific business verification number */}
                  {COUNTRY_VERIFICATION[providerCountry] && (
                    <div>
                      <label className="block text-sm font-medium text-[#111827] mb-1">
                        {COUNTRY_VERIFICATION[providerCountry].label} ({t('common.optional')})
                      </label>
                      <Input
                        value={verificationNumber}
                        onChange={(e) => setVerificationNumber(e.target.value)}
                        placeholder={COUNTRY_VERIFICATION[providerCountry].placeholder}
                      />
                      <p className="text-xs text-gray-500 mt-1">{COUNTRY_VERIFICATION[providerCountry].description}</p>
                    </div>
                  )}

                  {/* Info */}
                  <div className="p-4 bg-[#6c8aff]/10 border border-[#6c8aff]/20 rounded-xl">
                    <h3 className="font-medium text-[#5b7eff] mb-2">{t('verification.whatNeeded')}</h3>
                    <ul className="text-sm text-gray-600 space-y-1">
                      <li>* {COUNTRY_VERIFICATION[providerCountry]?.label || t('verification.gewerbescheinInfo')} ({t('common.optional')})</li>
                      <li>* {t('verification.passportPhotoInfo')}</li>
                      <li>* {t('verification.passportManualDataInfo')}</li>
                      <li>* {t('verification.documentsClarity')}</li>
                    </ul>
                  </div>

                  {/* Gewerbeschein Upload */}
                  <div>
                    <label className="block text-sm font-medium text-[#111827] mb-2">
                      {t('verification.gewerbescheinLabel')}
                    </label>
                    <ImageUpload
                      bucket="documents"
                      userId={userId}
                      maxFiles={1}
                      currentImages={gewerbeUrl ? [gewerbeUrl] : []}
                      onUpload={(urls) => setGewerbeUrl(urls[0])}
                      onRemove={() => setGewerbeUrl('')}
                      hint={t('verification.uploadHint')}
                    />
                  </div>

                  {/* Passport Photo Upload */}
                  <div>
                    <label className="block text-sm font-medium text-[#111827] mb-2">
                      {t('verification.passportPhotoLabel')} *
                    </label>
                    <ImageUpload
                      bucket="documents"
                      userId={userId}
                      maxFiles={1}
                      currentImages={passportPhotoUrl ? [passportPhotoUrl] : []}
                      onUpload={(urls) => setPassportPhotoUrl(urls[0])}
                      onRemove={() => setPassportPhotoUrl('')}
                      hint={t('verification.passportUploadHint')}
                    />
                  </div>

                  {/* Passport Data Fields */}
                  <div>
                    <h3 className="font-medium text-[#111827] mb-1">{t('verification.passportDataTitle')}</h3>
                    <p className="text-sm text-gray-500 mb-4">{t('verification.passportManualDataInfo')}</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input
                        label={`${t('verification.passportFirstName')} *`}
                        value={passportFirstName}
                        onChange={(e) => setPassportFirstName(e.target.value)}
                        required
                      />
                      <Input
                        label={`${t('verification.passportLastName')} *`}
                        value={passportLastName}
                        onChange={(e) => setPassportLastName(e.target.value)}
                        required
                      />
                      <Input
                        label={`${t('verification.passportDob')} *`}
                        type="date"
                        value={passportDob}
                        onChange={(e) => setPassportDob(e.target.value)}
                        max={new Date().toISOString().split('T')[0]}
                        required
                      />
                      <Input
                        label={`${t('verification.passportNumber')} *`}
                        value={passportNumber}
                        onChange={(e) => setPassportNumber(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <p className="text-xs text-gray-500">
                    {t('verification.privacyNote')}
                  </p>

                  <Button
                    type="submit"
                    className="w-full rounded-xl"
                    size="lg"
                    isLoading={submitting}
                    disabled={!passportPhotoUrl || !passportFirstName.trim() || !passportLastName.trim() || !passportDob || !passportNumber.trim()}
                  >
                    {submitting ? t('verification.ocrProcessing') : t('verification.submit')}
                  </Button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
