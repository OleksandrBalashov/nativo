'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Rating } from '@/components/ui/rating';
import { useTranslation } from '@/lib/i18n';

interface GoogleReviewsProps {
  providerId: string;
  googleRating?: number | null;
  googleReviewsCount?: number;
}

interface GoogleReview {
  id: string;
  author_name: string;
  author_photo_url: string | null;
  rating: number;
  text: string | null;
  time: string;
}

export function GoogleReviews({ providerId, googleRating, googleReviewsCount = 0 }: GoogleReviewsProps) {
  const { t } = useTranslation();
  const [reviews, setReviews] = useState<GoogleReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    async function fetchReviews() {
      const supabase = createClient();
      const { data } = await supabase
        .from('google_reviews')
        .select('*')
        .eq('provider_id', providerId)
        .order('time', { ascending: false })
        .limit(5);

      setReviews(data || []);
      setLoading(false);
    }
    fetchReviews();
  }, [providerId]);

  if (loading || (reviews.length === 0 && !googleRating)) return null;

  return (
    <div className="border border-white/65 rounded-xl overflow-hidden bg-white/75 backdrop-blur-xl">
      {/* Google header */}
      <div className="bg-gradient-to-r from-[#6c8aff]/10 to-emerald-500/10 px-4 py-3 flex items-center gap-3 border-b border-gray-200">
        <svg className="w-5 h-5" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
        </svg>
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-900">{t('socialProof.google.title')}</p>
          {googleRating && (
            <div className="flex items-center gap-2">
              <Rating value={googleRating} size="sm" readonly />
              <span className="text-xs text-gray-500">
                {googleRating.toFixed(1)} ({googleReviewsCount} {t('socialProof.google.reviews')})
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Reviews */}
      {reviews.length > 0 && (
        <div className="p-4">
          <div className={`space-y-3 ${expanded ? '' : 'max-h-[200px] overflow-hidden relative'}`}>
            {reviews.map((review) => (
              <div key={review.id} className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-[#f3f4f6] flex items-center justify-center text-xs font-bold text-gray-500 flex-shrink-0">
                  {review.author_photo_url ? (
                    <img src={review.author_photo_url} alt="" className="w-full h-full rounded-full object-cover" />
                  ) : (
                    review.author_name.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-900">{review.author_name}</span>
                    <Rating value={review.rating} size="sm" readonly />
                  </div>
                  {review.text && (
                    <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">{review.text}</p>
                  )}
                  <span className="text-xs text-gray-500">
                    {new Date(review.time).toLocaleDateString()}
                  </span>
                </div>
              </div>
            ))}

            {!expanded && reviews.length > 2 && (
              <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-white to-transparent" />
            )}
          </div>

          {reviews.length > 2 && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="text-sm text-[#6c8aff] hover:text-[#5b7eff] hover:underline mt-2 transition-colors"
            >
              {expanded ? t('common.less') : t('socialProof.google.showAll')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
