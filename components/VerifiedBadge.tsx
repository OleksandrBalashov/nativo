'use client';

import { BadgeCheck, ShieldCheck, Check } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

interface VerifiedBadgeProps {
  isVerified: boolean;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  className?: string;
}

export function VerifiedBadge({ isVerified, size = 'md', showLabel = true, className = '' }: VerifiedBadgeProps) {
  const { t } = useTranslation();

  if (!isVerified) return null;

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-sm px-3 py-1',
    lg: 'text-base px-4 py-1.5',
  };

  const iconSizePx = {
    sm: 12,
    md: 16,
    lg: 20,
  } as const;

  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-[#22c55e]/10 text-[#4ade80] font-medium border border-[#22c55e]/15 ${sizeClasses[size]} ${className}`} aria-label="Verified">
      <BadgeCheck size={iconSizePx[size]} />
      {showLabel && t('verified.badge')}
    </span>
  );
}

// Larger verified shield for provider profile
export function VerifiedShield({ className = '' }: { className?: string }) {
  const { t } = useTranslation();

  return (
    <div className={`bg-white border border-[#22c55e]/20 rounded-2xl p-4 ${className}`}>
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-[#22c55e]/10 flex items-center justify-center flex-shrink-0">
          <ShieldCheck size={24} className="text-[#4ade80]" />
        </div>
        <div>
          <h4 className="font-semibold text-[#4ade80]">{t('verified.shield.title')}</h4>
          <p className="text-sm text-[#4ade80]/70 mt-0.5">{t('verified.shield.subtitle')}</p>
          <div className="flex flex-wrap gap-2 mt-2">
            <span className="inline-flex items-center gap-1 text-xs bg-[#22c55e]/10 text-[#4ade80] px-2 py-1 rounded-full border border-[#22c55e]/15">
              <Check size={12} />
              {t('verified.shield.idChecked')}
            </span>
            <span className="inline-flex items-center gap-1 text-xs bg-[#22c55e]/10 text-[#4ade80] px-2 py-1 rounded-full border border-[#22c55e]/15">
              <Check size={12} />
              {t('verified.shield.escrowAvailable')}
            </span>
            <span className="inline-flex items-center gap-1 text-xs bg-[#22c55e]/10 text-[#4ade80] px-2 py-1 rounded-full border border-[#22c55e]/15">
              <Check size={12} />
              {t('verified.shield.disputeProtection')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
