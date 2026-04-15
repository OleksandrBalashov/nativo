'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Avatar } from '@/components/ui/avatar';
import { Rating } from '@/components/ui/rating';
import { useTranslation } from '@/lib/i18n';

interface FriendRecommendationsProps {
  providerId: string;
}

interface FriendReview {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  users: {
    full_name: string;
    avatar_url: string | null;
  };
}

export function FriendRecommendations({ providerId }: FriendRecommendationsProps) {
  const { t } = useTranslation();
  const [friendReviews, setFriendReviews] = useState<FriendReview[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchFriendReviews() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      // Get user's contacts
      const { data: contacts } = await supabase
        .from('user_contacts')
        .select('contact_id')
        .eq('user_id', user.id);

      if (!contacts || contacts.length === 0) {
        setLoading(false);
        return;
      }

      const contactIds = contacts.map((c: any) => c.contact_id);

      // Find reviews from contacts for this provider
      const { data: reviews } = await supabase
        .from('reviews')
        .select('id, rating, comment, created_at, users(full_name, avatar_url)')
        .eq('provider_id', providerId)
        .in('user_id', contactIds)
        .order('created_at', { ascending: false })
        .limit(5);

      setFriendReviews((reviews as any) || []);
      setLoading(false);
    }

    fetchFriendReviews();
  }, [providerId]);

  if (loading || friendReviews.length === 0) return null;

  return (
    <div className="bg-white border border-amber-500/20 rounded-2xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-lg">&#128101;</span>
        <h4 className="font-semibold text-amber-400 text-sm">
          {t('socialProof.friends.title')}
        </h4>
        <span className="text-xs bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded-full border border-amber-500/15">
          {friendReviews.length} {friendReviews.length === 1 ? t('socialProof.friends.friend') : t('socialProof.friends.friends')}
        </span>
      </div>

      <div className="space-y-2">
        {friendReviews.map((review) => (
          <div key={review.id} className="flex items-start gap-2.5 bg-[#f3f4f6] rounded-xl p-2.5">
            <Avatar
              src={review.users?.avatar_url}
              name={review.users?.full_name || 'User'}
              size="sm"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-gray-900">
                  {review.users?.full_name}
                </span>
                <Rating value={review.rating} size="sm" readonly />
              </div>
              {review.comment && (
                <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{review.comment}</p>
              )}
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs text-amber-400/70 mt-2">
        {t('socialProof.friends.hint')}
      </p>
    </div>
  );
}
