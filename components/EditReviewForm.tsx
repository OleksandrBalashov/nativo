'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ImageUpload } from '@/components/ui/image-upload';
import { useTranslation } from '@/lib/i18n';
import type { ReviewWithUser } from '@/types';

interface EditReviewFormProps {
  review: ReviewWithUser;
  userId: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

const REVIEW_TAG_KEYS = [
  'reviews.form.tags.quality',
  'reviews.form.tags.punctuality',
  'reviews.form.tags.cleanliness',
  'reviews.form.tags.goodPrice',
  'reviews.form.tags.recommend',
  'reviews.form.tags.fast',
  'reviews.form.tags.professional',
] as const;

export function EditReviewForm({
  review,
  userId,
  onSuccess,
  onCancel,
}: EditReviewFormProps) {
  const { t } = useTranslation();
  const [rating, setRating] = useState(review.rating);
  const [comment, setComment] = useState(review.comment || '');
  const [selectedTags, setSelectedTags] = useState<string[]>(review.tags || []);
  const [images, setImages] = useState<string[]>(review.images || []);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (rating === 0) {
      setError(t('reviews.form.ratingRequired'));
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/reviews', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          review_id: review.id,
          rating,
          comment: comment.trim() || null,
          tags: selectedTags.length > 0 ? selectedTags : [],
          images: images.length > 0 ? images : [],
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || t('reviews.edit.updateError'));
      }

      onSuccess?.();
    } catch (err: any) {
      setError(err.message || t('reviews.edit.updateError'));
    } finally {
      setSubmitting(false);
    }
  };

  // Calculate remaining time for editing
  const createdAt = new Date(review.created_at);
  const now = new Date();
  const hoursLeft = Math.max(0, 24 - (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60));
  const timeLeftText = hoursLeft > 1
    ? `${Math.floor(hoursLeft)} ${t('reviews.edit.hoursShort')}`
    : `${Math.floor(hoursLeft * 60)} ${t('reviews.edit.minutesShort')}`;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="p-3 bg-red-500/10 text-red-400 rounded-xl text-sm border border-red-500/15">
          {error}
        </div>
      )}

      <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl text-sm border border-amber-500/15">
        {t('reviews.edit.timeLeft', { time: timeLeftText })}
      </div>

      {/* Rating */}
      <div>
        <label className="block text-sm font-medium text-gray-900 mb-2">
          {t('reviews.form.ratingLabel')} *
        </label>
        <div className="flex items-center gap-2">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setRating(star)}
              className="text-3xl transition-transform hover:scale-110"
            >
              {star <= rating ? '⭐' : '☆'}
            </button>
          ))}
        </div>
      </div>

      {/* Comment */}
      <div>
        <Textarea
          label={t('reviews.form.commentLabel')}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder={t('reviews.form.commentPlaceholder')}
          rows={4}
          maxLength={2000}
        />
        <p className="text-xs text-gray-500 mt-1">{comment.length}/2000</p>
      </div>

      {/* Tags */}
      <div>
        <label className="block text-sm font-medium text-gray-900 mb-2">
          {t('reviews.edit.tagsLabel')}
        </label>
        <div className="flex flex-wrap gap-2">
          {REVIEW_TAG_KEYS.map((tagKey) => {
            const tagLabel = t(tagKey);
            return (
              <button
                key={tagKey}
                type="button"
                onClick={() => toggleTag(tagLabel)}
                className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${
                  selectedTags.includes(tagLabel)
                    ? 'bg-[#6c8aff]/10 border-[#8ba4ff] text-[#5b7eff]'
                    : 'bg-white border-gray-200 text-gray-500 hover:border-gray-300'
                }`}
              >
                {tagLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Images */}
      <div>
        <label className="block text-sm font-medium text-gray-900 mb-2">
          {t('reviews.edit.photosLabel')}
        </label>
        <ImageUpload
          bucket="reviews"
          userId={userId}
          multiple
          maxFiles={5}
          currentImages={images}
          onUpload={(urls) => setImages([...images, ...urls])}
          onRemove={(url) => setImages(images.filter((i) => i !== url))}
          hint={t('reviews.form.photosHint')}
        />
      </div>

      {/* Actions */}
      <div className="flex gap-3 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('reviews.form.cancel')}
        </Button>
        <Button type="submit" isLoading={submitting} disabled={rating === 0}>
          {t('reviews.edit.saveChanges')}
        </Button>
      </div>
    </form>
  );
}

// Helper function to check if review can be edited
export function canEditReview(review: { created_at: string; provider_response?: string | null }): boolean {
  if (review.provider_response) return false;

  const createdAt = new Date(review.created_at);
  const now = new Date();
  const hoursDiff = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60);

  return hoursDiff <= 24;
}
