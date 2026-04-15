'use client';

import { useTranslation } from '@/lib/i18n';

interface TProps {
  k: string;
  params?: Record<string, string | number>;
}

export function T({ k, params }: TProps) {
  const { t } = useTranslation();
  return <>{t(k, params)}</>;
}
