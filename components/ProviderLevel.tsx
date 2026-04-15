'use client';

import { User, BadgeCheck, Award, Crown } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

type ProviderTier = 'new' | 'verified' | 'established' | 'top';

interface ProviderLevelProps {
  isVerified: boolean;
  rating: number;
  reviewsCount: number;
  completedOrders?: number;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  className?: string;
}

function calculateTier(props: ProviderLevelProps): ProviderTier {
  const { isVerified, rating, reviewsCount, completedOrders = 0 } = props;

  if (isVerified && rating >= 4.8 && reviewsCount >= 25 && completedOrders >= 25) return 'top';
  if (isVerified && rating >= 4.5 && reviewsCount >= 10 && completedOrders >= 10) return 'established';
  if (isVerified && reviewsCount >= 3) return 'verified';
  return 'new';
}

const tierConfig = {
  new: {
    icon: User,
    colorClass: 'bg-gray-100 text-gray-500 border-gray-200',
    labelKey: 'providers.level.new',
  },
  verified: {
    icon: BadgeCheck,
    colorClass: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/15',
    labelKey: 'providers.level.verified',
  },
  established: {
    icon: Award,
    colorClass: 'bg-blue-500/10 text-blue-600 border-blue-500/15',
    labelKey: 'providers.level.established',
  },
  top: {
    icon: Crown,
    colorClass: 'bg-amber-500/10 text-amber-600 border-amber-500/15',
    labelKey: 'providers.level.top',
  },
};

export function ProviderLevel(props: ProviderLevelProps) {
  const { size = 'md', showLabel = true, className = '' } = props;
  const { t } = useTranslation();
  const tier = calculateTier(props);

  // Don't show badge for 'new' tier unless explicitly needed
  if (tier === 'new' && !showLabel) return null;

  const config = tierConfig[tier];
  const Icon = config.icon;

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-sm px-2.5 py-1',
    lg: 'text-base px-3 py-1.5',
  };

  const iconSize = { sm: 12, md: 14, lg: 18 } as const;

  return (
    <span className={`inline-flex items-center gap-1 rounded-full font-medium border ${config.colorClass} ${sizeClasses[size]} ${className}`}>
      <Icon size={iconSize[size]} />
      {showLabel && t(config.labelKey)}
    </span>
  );
}

export { calculateTier, type ProviderTier };
