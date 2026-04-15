'use client';

import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar } from '@/components/ui/avatar';
import { Rating } from '@/components/ui/rating';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { formatRelativeTime } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import { Reply } from 'lucide-react';
import { EditReviewForm, canEditReview } from '@/components/EditReviewForm';
import { ReportReviewModal } from '@/components/ReportReviewModal';
import type { ReviewWithUser } from '@/types';

interface ReviewCardProps {
  review: ReviewWithUser;
  isOwnProvider?: boolean;
  isOwnReview?: boolean;
  currentUserId?: string;
  onRespond?: (reviewId: string, response: string) => Promise<void>;
  onEdit?: () => void;
}

export function ReviewCard({
  review,
  isOwnProvider = false,
  isOwnReview = false,
  currentUserId,
  onRespond,
  onEdit,
}: ReviewCardProps) {
  const { t } = useTranslation();
  const [showResponseForm, setShowResponseForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [response, setResponse] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmitResponse = async () => {
    if (!response.trim() || !onRespond) return;

    setSubmitting(true);
    try {
      await onRespond(review.id, response.trim());
      setShowResponseForm(false);
      setResponse('');
    } catch (error) {
      console.error('Error submitting response:', error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div role="article" className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl overflow-hidden transition-all duration-500 ease-out hover:bg-white/88 hover:border-white/80 hover:shadow-glass-hover">
      <div className="p-4">
        <div className="flex items-start gap-3">
          <Avatar
            src={review.users?.avatar_url}
            name={review.users?.full_name || t('reviews.defaultUser')}
            size="md"
          />

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-medium text-gray-900">
                  {review.users?.full_name || t('reviews.defaultUser')}
                </span>
                <div className="flex items-center gap-2 mt-1">
                  <Rating value={review.rating} size="sm" showValue={false} />
                  <span className="text-xs text-gray-500">
                    {formatRelativeTime(review.created_at)}
                  </span>
                  {/* Edit button for own reviews within 24h */}
                  {isOwnReview && canEditReview(review) && !showEditForm && (
                    <button
                      onClick={() => setShowEditForm(true)}
                      className="text-xs text-[#5b7eff] hover:text-[#6c8aff] transition-colors duration-300"
                    >
                      ✏️ {t('reviews.edit')}
                    </button>
                  )}
                  {/* Report button for other users' reviews */}
                  {currentUserId && !isOwnReview && (
                    <button
                      onClick={() => setShowReportModal(true)}
                      className="text-xs text-gray-500 hover:text-red-400 transition-colors duration-300"
                      title={t('reviews.report')}
                      aria-label={t('reviews.report')}
                    >
                      🚩
                    </button>
                  )}
                </div>
              </div>

              {review.is_verified && (
                <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium bg-[#22c55e]/10 text-[#4ade80] border border-[#22c55e]/15 rounded-full">
                  ✓ {t('reviews.verifiedBadge')}
                </span>
              )}
            </div>

            {/* Edit Form */}
            {showEditForm && currentUserId && (
              <div className="mt-4">
                <EditReviewForm
                  review={review}
                  userId={currentUserId}
                  onSuccess={() => {
                    setShowEditForm(false);
                    onEdit?.();
                  }}
                  onCancel={() => setShowEditForm(false)}
                />
              </div>
            )}

            {!showEditForm && review.service_type && (
              <p className="text-sm text-gray-500 mt-1">
                {t('reviews.serviceType', { type: review.service_type })}
              </p>
            )}

            {!showEditForm && review.comment && (
              <p className="mt-2 text-gray-500">
                {review.comment}
              </p>
            )}

            {!showEditForm && review.tags && review.tags.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {review.tags.map((tag) => (
                  <span key={tag} className="inline-flex items-center px-2 py-0.5 text-xs bg-white/60 text-gray-500 border border-white/55 rounded-full">
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {/* Review Images */}
            {!showEditForm && review.images && review.images.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {review.images.map((img, index) => (
                  <a
                    key={index}
                    href={img}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block w-20 h-20 rounded-lg overflow-hidden border border-white/55 hover:border-white/75 transition-colors duration-300"
                  >
                    <img
                      src={img}
                      alt={t('reviews.photoAlt', { index: index + 1 })}
                      className="w-full h-full object-cover"
                    />
                  </a>
                ))}
              </div>
            )}

            {/* Provider Response */}
            {!showEditForm && review.provider_response && (
              <div className="mt-4 pl-4 border-l-2 border-[#6c8aff]/30 bg-[#f3f4f6] rounded-r-lg p-3">
                <div className="flex items-center gap-2 mb-1">
                  <Reply size={16} className="text-[#5b7eff]" />
                  <span className="text-sm font-medium text-[#5b7eff]">{t('reviews.providerResponse')}</span>
                  {review.provider_response_at && (
                    <span className="text-xs text-gray-500">
                      {formatRelativeTime(review.provider_response_at)}
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-500">{review.provider_response}</p>
              </div>
            )}

            {/* Response Form for Provider */}
            {!showEditForm && isOwnProvider && !review.provider_response && (
              <div className="mt-4">
                {!showResponseForm ? (
                  <button
                    onClick={() => setShowResponseForm(true)}
                    className="text-sm text-[#5b7eff] hover:text-[#6c8aff] flex items-center gap-1 transition-colors duration-300"
                  >
                    <Reply size={16} />
                    {t('reviews.respondToReview')}
                  </button>
                ) : (
                  <div className="space-y-3">
                    <Textarea
                      value={response}
                      onChange={(e) => setResponse(e.target.value)}
                      placeholder={t('reviews.responsePlaceholder')}
                      rows={3}
                      maxLength={1000}
                      className="bg-white/72 backdrop-blur-md border border-white/60 text-gray-900 placeholder:text-gray-600 rounded-2xl focus:border-[#6c8aff]/45 focus:ring-1 focus:ring-[#6c8aff]/12"
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-500">{response.length}/1000</span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setShowResponseForm(false);
                            setResponse('');
                          }}
                          className="px-4 py-2 text-sm font-medium text-gray-500 bg-white/65 backdrop-blur-md border border-white/55 rounded-2xl hover:bg-white/80 transition-colors duration-300"
                        >
                          {t('common.cancel')}
                        </button>
                        <button
                          onClick={handleSubmitResponse}
                          disabled={!response.trim() || submitting}
                          className="px-4 py-2 text-sm font-medium text-white bg-[#6c8aff] hover:bg-[#5b7eff] rounded-2xl transition-colors duration-300 disabled:opacity-50"
                        >
                          {submitting ? '...' : t('reviews.respond')}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Report Modal */}
      {showReportModal && (
        <ReportReviewModal
          reviewId={review.id}
          onClose={() => setShowReportModal(false)}
        />
      )}
    </div>
  );
}
