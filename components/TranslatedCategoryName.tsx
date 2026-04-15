'use client';

import { useTranslation } from '@/lib/i18n';
import { getCategoryName } from '@/lib/utils';

interface TranslatedCategoryNameProps {
  category: any;
  fallback?: string;
}

export function TranslatedCategoryName({ category, fallback = '' }: TranslatedCategoryNameProps) {
  const { language } = useTranslation();
  return <>{getCategoryName(category, language) || fallback}</>;
}
