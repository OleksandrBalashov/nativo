'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Rating } from '@/components/ui/rating';
import { ImageUpload } from '@/components/ui/image-upload';
import { useTranslation } from '@/lib/i18n';

interface WriteReviewFormProps {
  providerId: string;
  requestId?: string;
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

export function WriteReviewForm({
  providerId,
  requestId,
  userId,
  onSuccess,
  onCancel,
}: WriteReviewFormProps) {
  const { t } = useTranslation();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>([]);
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
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider_id: providerId,
          request_id: requestId || null,
          rating,
          comment: comment.trim() || null,
          tags: selectedTags.length > 0 ? selectedTags : null,
          images: images.length > 0 ? images : null,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || t('reviews.form.submitError'));
      }

      onSuccess?.();
    } catch (err: any) {
      setError(err.message || t('reviews.form.submitError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="p-3 bg-red-500/10 text-red-400 rounded-2xl text-sm border border-red-500/15">
          {error}
        </div>
      )}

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
              {star <= rating ? '\u2B50' : '\u2606'}
            </button>
          ))}
          {rating > 0 && (
            <span className="text-sm text-gray-500 ml-2">
              {rating === 5 && t('reviews.form.ratings.excellent')}
              {rating === 4 && t('reviews.form.ratings.good')}
              {rating === 3 && t('reviews.form.ratings.normal')}
              {rating === 2 && t('reviews.form.ratings.bad')}
              {rating === 1 && t('reviews.form.ratings.terrible')}
            </span>
          )}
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
          {t('reviews.form.tagsLabel')}
        </label>
        <div className="flex flex-wrap gap-2">
          {REVIEW_TAG_KEYS.map((tagKey) => {
            const tagLabel = t(tagKey);
            return (
              <button
                key={tagKey}
                type="button"
                onClick={() => toggleTag(tagLabel)}
                className={`px-3 py-1.5 text-sm rounded-xl border transition-colors duration-300 ${
                  selectedTags.includes(tagLabel)
                    ? 'bg-[#6c8aff]/10 border-[#6c8aff]/30 text-[#5b7eff]'
                    : 'bg-[#f3f4f6] border-gray-200 text-gray-500 hover:border-[#6c8aff]/30'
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
          {t('reviews.form.photosLabel')}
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
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} className="border-gray-200 text-gray-500 rounded-xl font-medium text-sm hover:border-gray-300">
            {t('reviews.form.cancel')}
          </Button>
        )}
        <Button type="submit" isLoading={submitting} disabled={rating === 0} className="bg-[#6c8aff] hover:bg-[#5b7eff] rounded-xl font-medium text-sm">
          {t('reviews.form.submit')}
        </Button>
      </div>
    </form>
  );
}
