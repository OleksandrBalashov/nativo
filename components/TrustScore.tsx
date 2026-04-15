'use client';

import { useTranslation } from '@/lib/i18n';

interface TrustScoreProps {
  /** Verification status: 'verified' | 'pending' | 'none' */
  verificationStatus?: string;
  rating?: number | null;
  reviewsCount?: number | null;
  completedOrders?: number | null;
  /** 'full' shows label + bar + description, 'badge' shows compact chip */
  variant?: 'full' | 'badge';
  className?: string;
}

/**
 * Computes a 0–100 Trust Score from provider attributes:
 * - Verification: 0 / 10 (pending) / 30 (verified)
 * - Rating:       up to 40 pts  (rating/5 * 40)
 * - Reviews:      up to 15 pts  (min(count, 50)/50 * 15)
 * - Completed:    up to 15 pts  (min(count, 100)/100 * 15)
 */
export function computeTrustScore({
  verificationStatus,
  rating,
  reviewsCount,
  completedOrders,
}: {
  verificationStatus?: string | null;
  rating?: number | null;
  reviewsCount?: number | null;
  completedOrders?: number | null;
}): number {
  let score = 0;

  // Verification (max 30)
  if (verificationStatus === 'verified') score += 30;
  else if (verificationStatus === 'pending') score += 10;

  // Rating (max 40)
  if (rating && rating > 0) score += (rating / 5) * 40;

  // Reviews (max 15)
  if (reviewsCount && reviewsCount > 0) score += (Math.min(reviewsCount, 50) / 50) * 15;

  // Completed orders (max 15)
  if (completedOrders && completedOrders > 0) score += (Math.min(completedOrders, 100) / 100) * 15;

  return Math.round(Math.min(score, 100));
}

function getTrustLevel(score: number): {
  label: string;
  emoji: string;
  color: string;
  barColor: string;
  bgColor: string;
} {
  if (score >= 80) return { label: 'trustScore.excellent', emoji: '🏆', color: '#16a34a', barColor: '#22c55e', bgColor: '#dcfce7' };
  if (score >= 60) return { label: 'trustScore.good',      emoji: '⭐', color: '#2563eb', barColor: '#6c8aff', bgColor: '#eff6ff' };
  if (score >= 40) return { label: 'trustScore.reliable',  emoji: '👍', color: '#d97706', barColor: '#f59e0b', bgColor: '#fffbeb' };
  return              { label: 'trustScore.new',           emoji: '🔵', color: '#6b7280', barColor: '#9ca3af', bgColor: '#f3f4f6' };
}

export function TrustScore({
  verificationStatus,
  rating,
  reviewsCount,
  completedOrders,
  variant = 'badge',
  className = '',
}: TrustScoreProps) {
  const { t } = useTranslation();
  const score = computeTrustScore({ verificationStatus, rating, reviewsCount, completedOrders });
  const level = getTrustLevel(score);

  if (variant === 'badge') {
    return (
      <span
        title={`${t('trustScore.title')}: ${score}/100`}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${className}`}
        style={{ backgroundColor: level.bgColor, color: level.color }}
      >
        <span>{level.emoji}</span>
        <span>{score}</span>
      </span>
    );
  }

  // Full variant
  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-gray-700">{t('trustScore.title')}</span>
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium"
            style={{ backgroundColor: level.bgColor, color: level.color }}
          >
            {level.emoji} {t(level.label)}
          </span>
        </div>
        <span className="text-xl font-bold" style={{ color: level.color }}>{score}<span className="text-sm font-normal text-gray-400">/100</span></span>
      </div>

      {/* Progress bar */}
      <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${score}%`, backgroundColor: level.barColor }}
        />
      </div>

      {/* Breakdown */}
      <div className="grid grid-cols-2 gap-1 text-xs text-gray-500">
        <span>{t('trustScore.verification')}: {verificationStatus === 'verified' ? '+30' : verificationStatus === 'pending' ? '+10' : '+0'}</span>
        <span>{t('trustScore.rating')}: +{Math.round((rating ?? 0) / 5 * 40)}</span>
        <span>{t('trustScore.reviews')}: +{Math.round(Math.min(reviewsCount ?? 0, 50) / 50 * 15)}</span>
        <span>{t('trustScore.completed')}: +{Math.round(Math.min(completedOrders ?? 0, 100) / 100 * 15)}</span>
      </div>
    </div>
  );
}
