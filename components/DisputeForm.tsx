'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/lib/i18n';

interface DisputeFormProps {
  escrowId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

const DISPUTE_REASONS = [
  'work_not_completed',
  'poor_quality',
  'wrong_service',
  'overcharged',
  'no_show',
  'other',
] as const;

export function DisputeForm({ escrowId, onSuccess, onCancel }: DisputeFormProps) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!reason) {
      setError(t('dispute.errors.reasonRequired'));
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/disputes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          escrow_id: escrowId,
          reason,
          description: description || null,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to open dispute');
      }

      onSuccess();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4">
        <h3 className="font-semibold text-red-400 mb-1">{t('dispute.title')}</h3>
        <p className="text-sm text-red-400/80">{t('dispute.description')}</p>
      </div>

      {/* Reason selection */}
      <div>
        <label className="block text-sm font-semibold text-gray-900 mb-2">
          {t('dispute.reasonLabel')}
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {DISPUTE_REASONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setReason(r)}
              className={`text-left px-4 py-3 rounded-xl border-2 text-sm transition-all ${
                reason === r
                  ? 'border-red-400 bg-red-500/10 text-red-400 font-medium'
                  : 'border-gray-200 hover:border-gray-300 text-gray-500 bg-white'
              }`}
            >
              {t(`dispute.reasons.${r}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Description */}
      <div>
        <label className="block text-sm font-semibold text-gray-900 mb-2">
          {t('dispute.detailsLabel')}
        </label>
        <Textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t('dispute.detailsPlaceholder')}
          rows={4}
        />
      </div>

      {error && (
        <div className="bg-red-500/10 text-red-400 px-4 py-3 rounded-xl text-sm border border-red-500/15">
          {error}
        </div>
      )}

      <div className="flex gap-3">
        <Button
          type="submit"
          isLoading={submitting}
          className="bg-red-600 hover:bg-red-700"
        >
          {t('dispute.submit')}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('common.cancel')}
        </Button>
      </div>
    </form>
  );
}
