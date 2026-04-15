'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/lib/i18n';

interface EscrowStatusProps {
  escrow: {
    id: string;
    amount: number;
    currency: string;
    status: string;
    funded_at?: string;
    released_at?: string;
    disputed_at?: string;
    auto_release_at?: string;
  };
  isClient: boolean;
  onRelease?: () => void;
  onDispute?: () => void;
  onCancel?: () => void;
}

const statusConfig: Record<string, { color: string; bg: string; icon: string }> = {
  pending: { color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20', icon: '⏳' },
  funded: { color: 'text-[#5b7eff]', bg: 'bg-[#6c8aff]/10 border-[#6c8aff]/20', icon: '🔒' },
  released: { color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20', icon: '✅' },
  disputed: { color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20', icon: '⚠️' },
  refunded: { color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/20', icon: '↩️' },
  cancelled: { color: 'text-gray-500', bg: 'bg-white border-gray-200', icon: '❌' },
};

export function EscrowStatus({ escrow, isClient, onRelease, onDispute, onCancel }: EscrowStatusProps) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState('');

  const config = statusConfig[escrow.status] || statusConfig.pending;

  const steps = [
    { key: 'funded', label: t('escrow.steps.funded'), done: ['funded', 'released', 'disputed'].includes(escrow.status) },
    { key: 'work', label: t('escrow.steps.workInProgress'), done: ['released'].includes(escrow.status) },
    { key: 'released', label: t('escrow.steps.released'), done: escrow.status === 'released' },
  ];

  const handleAction = async (action: string, callback?: () => void) => {
    if (!callback) return;
    setLoading(action);
    try {
      await callback();
    } finally {
      setLoading('');
    }
  };

  const daysUntilAutoRelease = escrow.auto_release_at
    ? Math.max(0, Math.ceil((new Date(escrow.auto_release_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : null;

  return (
    <div className={`rounded-xl border-2 p-5 ${config.bg}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="text-xl">{config.icon}</span>
          <div>
            <h3 className="font-semibold text-sm text-gray-900">{t('escrow.title')}</h3>
            <p className={`text-sm font-medium ${config.color}`}>
              {t(`escrow.status.${escrow.status}`)}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold text-gray-900">{escrow.amount} {escrow.currency}</p>
          {escrow.status === 'funded' && daysUntilAutoRelease !== null && (
            <p className="text-xs text-gray-500">
              {t('escrow.autoRelease', { days: String(daysUntilAutoRelease) })}
            </p>
          )}
        </div>
      </div>

      {/* Progress steps */}
      {escrow.status !== 'cancelled' && escrow.status !== 'refunded' && (
        <div className="flex items-center gap-2 mb-4">
          {steps.map((step, i) => (
            <div key={step.key} className="flex items-center flex-1">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                  step.done ? 'bg-[#22c55e] text-white' : 'bg-[#f3f4f6] text-gray-500'
                }`}
                aria-label={`${step.label}: ${step.done ? t('escrow.steps.completed') : t('escrow.steps.pending')}`}
              >
                {step.done ? '✓' : i + 1}
              </div>
              <span className={`ml-1.5 text-xs ${step.done ? 'text-emerald-400 font-medium' : 'text-gray-500'}`}>
                {step.label}
              </span>
              {i < steps.length - 1 && (
                <div className={`flex-1 h-0.5 mx-2 ${step.done ? 'bg-[#22c55e]/40' : 'bg-[#f3f4f6]'}`} />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Actions */}
      {escrow.status === 'funded' && (
        <div className="flex flex-wrap gap-2 pt-3 border-t border-gray-200">
          {isClient && onRelease && (
            <Button
              size="sm"
              className="bg-[#22c55e] hover:bg-[#16a34a]"
              onClick={() => handleAction('release', onRelease)}
              isLoading={loading === 'release'}
            >
              {t('escrow.actions.release')}
            </Button>
          )}
          {onDispute && (
            <Button
              size="sm"
              variant="outline"
              className="text-red-400 border-red-500/20 hover:bg-red-500/10"
              onClick={() => handleAction('dispute', onDispute)}
              isLoading={loading === 'dispute'}
            >
              {t('escrow.actions.openDispute')}
            </Button>
          )}
          {isClient && onCancel && (
            <Button
              size="sm"
              variant="outline"
              className="text-gray-500 border-gray-200"
              onClick={() => handleAction('cancel', onCancel)}
              isLoading={loading === 'cancel'}
            >
              {t('escrow.actions.cancel')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
