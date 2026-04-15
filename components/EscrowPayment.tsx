'use client';

import { useState } from 'react';
import { ShieldCheck, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useTranslation } from '@/lib/i18n';

interface EscrowPaymentProps {
  requestId: string;
  responseId: string;
  providerId: string;
  suggestedAmount?: number;
  onSuccess: (escrowId: string) => void;
  onSkip: () => void;
  onCancel: () => void;
}

export function EscrowPayment({
  requestId,
  responseId,
  providerId,
  suggestedAmount,
  onSuccess,
  onSkip,
  onCancel,
}: EscrowPaymentProps) {
  const { t } = useTranslation();
  const [amount, setAmount] = useState(suggestedAmount ? String(suggestedAmount) : '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleCreateEscrow = async () => {
    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount <= 0) {
      setError(t('escrow.errors.invalidAmount'));
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/escrow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_id: requestId,
          response_id: responseId,
          provider_id: providerId,
          amount: numAmount,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to create escrow');
      }

      const escrow = await res.json();
      onSuccess(escrow.id);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white border border-[#6c8aff]/20 rounded-2xl p-6">
      {/* Shield icon */}
      <div className="flex items-center gap-3 mb-4">
        <div className="w-12 h-12 rounded-full bg-[#6c8aff]/10 flex items-center justify-center">
          <ShieldCheck size={24} className="text-[#5b7eff]" />
        </div>
        <div>
          <h3 className="font-bold text-gray-900">{t('escrow.payment.title')}</h3>
          <p className="text-sm text-[#5b7eff]">{t('escrow.payment.subtitle')}</p>
        </div>
      </div>

      {/* How it works */}
      <div className="bg-[#f3f4f6] rounded-xl p-4 mb-4">
        <p className="text-xs font-semibold text-gray-500 mb-2">{t('escrow.payment.howItWorks')}</p>
        <ol className="space-y-1.5 text-sm text-gray-500">
          <li className="flex items-start gap-2">
            <span className="w-5 h-5 rounded-full bg-[#6c8aff]/10 text-[#5b7eff] flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">1</span>
            {t('escrow.payment.step1')}
          </li>
          <li className="flex items-start gap-2">
            <span className="w-5 h-5 rounded-full bg-[#6c8aff]/10 text-[#5b7eff] flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">2</span>
            {t('escrow.payment.step2')}
          </li>
          <li className="flex items-start gap-2">
            <span className="w-5 h-5 rounded-full bg-[#6c8aff]/10 text-[#5b7eff] flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">3</span>
            {t('escrow.payment.step3')}
          </li>
        </ol>
      </div>

      {/* Amount input */}
      <div className="mb-4">
        <label className="block text-sm font-semibold text-gray-900 mb-1">
          {t('escrow.payment.amount')}
        </label>
        <div className="relative">
          <Input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            min="1"
            step="0.01"
            className="pr-12 text-lg font-semibold"
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 font-medium">EUR</span>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 text-red-400 px-4 py-2 rounded-xl text-sm mb-4 border border-red-500/15">
          {error}
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-2">
        <Button
          onClick={handleCreateEscrow}
          isLoading={submitting}
          className="flex-1 bg-[#6c8aff] hover:bg-[#5b7eff] rounded-xl font-medium text-sm"
        >
          <Lock size={16} className="mr-1.5" />
          {t('escrow.payment.createEscrow')}
        </Button>
        <Button
          variant="outline"
          onClick={onSkip}
          className="text-gray-500 border-gray-200 rounded-xl font-medium text-sm"
        >
          {t('escrow.payment.skipEscrow')}
        </Button>
      </div>
      <button
        type="button"
        onClick={onCancel}
        className="w-full mt-2 text-sm text-gray-500 hover:text-gray-900 transition-colors"
      >
        {t('common.cancel')}
      </button>
    </div>
  );
}
