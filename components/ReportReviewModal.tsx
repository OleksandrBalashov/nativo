'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/lib/i18n';

interface ReportReviewModalProps {
  reviewId: string;
  onClose: () => void;
  onSuccess?: () => void;
}

const REPORT_REASON_KEYS = [
  { value: 'spam', labelKey: 'reviews.report.reasons.spam' },
  { value: 'inappropriate', labelKey: 'reviews.report.reasons.inappropriate' },
  { value: 'fake', labelKey: 'reviews.report.reasons.fake' },
  { value: 'harassment', labelKey: 'reviews.report.reasons.harassment' },
  { value: 'personal_info', labelKey: 'reviews.report.reasons.personalInfo' },
  { value: 'other', labelKey: 'reviews.report.reasons.other' },
] as const;

export function ReportReviewModal({ reviewId, onClose, onSuccess }: ReportReviewModalProps) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason) {
      setError(t('reviews.report.reasonRequired'));
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          review_id: reviewId,
          reason,
          description: description.trim() || null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || t('reviews.report.submitError'));
      }

      setSuccess(true);
      onSuccess?.();
      setTimeout(onClose, 2000);
    } catch (err: any) {
      setError(err.message || t('reviews.report.submitError'));
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
        <div className="bg-white/92 backdrop-blur-2xl border border-white/70 rounded-2xl p-6 max-w-md w-full mx-4 text-center shadow-glass-hover">
          <div className="text-5xl mb-4">✅</div>
          <h3 className="text-lg font-semibold mb-2 text-gray-900">{t('reviews.report.successTitle')}</h3>
          <p className="text-gray-500">
            {t('reviews.report.successMessage')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-white/92 backdrop-blur-2xl border border-white/70 rounded-2xl p-6 max-w-md w-full mx-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">{t('reviews.report.title')}</h3>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-900 text-2xl leading-none transition-colors"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-red-500/10 text-red-400 rounded-xl text-sm border border-red-500/15">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-900 mb-2">
              {t('reviews.report.reasonLabel')} *
            </label>
            <div className="space-y-2">
              {REPORT_REASON_KEYS.map((r) => (
                <label
                  key={r.value}
                  className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                    reason === r.value
                      ? 'border-[#6c8aff] bg-[#6c8aff]/10'
                      : 'border-gray-200 hover:border-gray-300 bg-[#f3f4f6]'
                  }`}
                >
                  <input
                    type="radio"
                    name="reason"
                    value={r.value}
                    checked={reason === r.value}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-4 h-4 text-[#6c8aff] accent-[#6c8aff]"
                  />
                  <span className="text-sm text-gray-900">{t(r.labelKey)}</span>
                </label>
              ))}
            </div>
          </div>

          <Textarea
            label={t('reviews.report.commentsLabel')}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t('reviews.report.commentsPlaceholder')}
            rows={3}
          />

          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="flex-1 border-gray-200 hover:border-gray-300"
            >
              {t('reviews.report.cancel')}
            </Button>
            <Button
              type="submit"
              isLoading={submitting}
              className="flex-1 bg-red-600 hover:bg-red-700"
            >
              {t('reviews.report.submit')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
