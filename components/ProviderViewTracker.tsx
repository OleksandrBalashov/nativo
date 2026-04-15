'use client';

import { useEffect } from 'react';
import { trackProviderView } from './RecommendedProviders';

interface ProviderViewTrackerProps {
  providerId: string;
  categoryId: number;
}

export function ProviderViewTracker({ providerId, categoryId }: ProviderViewTrackerProps) {
  useEffect(() => {
    // Track this provider view for recommendations
    trackProviderView(providerId, categoryId);
  }, [providerId, categoryId]);

  return null; // This component doesn't render anything
}
