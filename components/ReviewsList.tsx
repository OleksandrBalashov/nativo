'use client';

import { useState, useEffect } from 'react';
import { ReviewCard } from '@/components/cards/ReviewCard';
import { createClient } from '@/lib/supabase/client';
import { useTranslation } from '@/lib/i18n';
import type { ReviewWithUser } from '@/types';

interface ReviewsListProps {
  reviews: ReviewWithUser[];
  providerId: string;
  isOwnProvider: boolean;
}

export function ReviewsList({ reviews: initialReviews, providerId, isOwnProvider }: ReviewsListProps) {
  const { t } = useTranslation();
  const [reviews, setReviews] = useState<ReviewWithUser[]>(initialReviews);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const supabase = createClient();

  useEffect(() => {
    async function getCurrentUser() {
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUserId(user?.id || null);
    }
    getCurrentUser();
  }, []);

  const handleRespondToReview = async (reviewId: string, response: string) => {
    const res = await fetch('/api/reviews', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ review_id: reviewId, response }),
    });

    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'Failed to submit response');
    }

    const updatedReview = await res.json();

    // Update local state
    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId
          ? { ...r, provider_response: updatedReview.provider_response, provider_response_at: updatedReview.provider_response_at }
          : r
      )
    );
  };

  const handleEditReview = async () => {
    // Reload reviews after edit
    const res = await fetch(`/api/reviews?provider_id=${providerId}`);
    if (res.ok) {
      const updatedReviews = await res.json();
      setReviews(updatedReviews);
    }
  };

  if (reviews.length === 0) {
    return (
      <p className="text-gray-500 text-center py-8">
        {t('reviews.list.noReviews')}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {reviews.map((review) => (
        <ReviewCard
          key={review.id}
          review={review}
          isOwnProvider={isOwnProvider}
          isOwnReview={currentUserId === review.user_id}
          currentUserId={currentUserId || undefined}
          onRespond={isOwnProvider ? handleRespondToReview : undefined}
          onEdit={handleEditReview}
        />
      ))}
    </div>
  );
}
