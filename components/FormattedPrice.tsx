'use client';

import { useTranslation } from '@/lib/i18n';
import { formatPriceRange } from '@/lib/utils';

interface FormattedPriceProps {
  priceFrom?: number | null;
  priceTo?: number | null;
  priceUnit?: string | null;
  className?: string;
}

export function FormattedPrice({ priceFrom, priceTo, priceUnit, className }: FormattedPriceProps) {
  const { t } = useTranslation();

  return (
    <span className={className}>
      {formatPriceRange(
        priceFrom ?? undefined,
        priceTo ?? undefined,
        priceUnit ?? undefined,
        t
      )}
    </span>
  );
}
