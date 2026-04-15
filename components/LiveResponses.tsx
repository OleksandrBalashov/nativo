'use client';

import { useState, useEffect, useRef } from 'react';
import { MessageCircle, Bell, Clock } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useTranslation } from '@/lib/i18n';
import { formatRelativeTime } from '@/lib/utils';
import Link from 'next/link';

interface LiveResponse {
  id: string;
  message: string;
  price: number | null;
  estimated_time: string | null;
  created_at: string;
  provider: {
    id: string;
    title: string;
    rating: number;
    reviews_count: number;
    response_time_hours: number | null;
    user: {
      full_name: string;
      avatar_url: string | null;
    };
  };
}

interface LiveResponsesProps {
  requestId: string;
  className?: string;
}

export function LiveResponses({ requestId, className }: LiveResponsesProps) {
  const { t } = useTranslation();
  const [responses, setResponses] = useState<LiveResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [newResponseIds, setNewResponseIds] = useState<Set<string>>(new Set());
  const pollInterval = useRef<NodeJS.Timeout | null>(null);

  async function fetchResponses() {
    const supabase = createClient();
    const { data } = await supabase
      .from('responses')
      .select(`
        id, message, price, estimated_time, created_at,
        provider:providers!provider_id(
          id, title, rating, reviews_count, response_time_hours,
          user:users!providers_user_id_fkey(full_name, avatar_url)
        )
      `)
      .eq('request_id', requestId)
      .order('created_at', { ascending: false });

    if (data) {
      const existing = new Set(responses.map(r => r.id));
      const newIds = new Set<string>();
      (data as any[]).forEach(r => {
        if (!existing.has(r.id) && responses.length > 0) {
          newIds.add(r.id);
        }
      });
      if (newIds.size > 0) {
        setNewResponseIds(prev => new Set([...Array.from(prev), ...Array.from(newIds)]));
        // Clear "new" highlight after 5 seconds
        setTimeout(() => {
          setNewResponseIds(prev => {
            const updated = new Set(prev);
            newIds.forEach(id => updated.delete(id));
            return updated;
          });
        }, 5000);
      }
      setResponses(data as any[]);
    }
    setLoading(false);
  }

  useEffect(() => {
    fetchResponses();
    // Poll every 10 seconds for new responses
    pollInterval.current = setInterval(fetchResponses, 10000);
    return () => {
      if (pollInterval.current) clearInterval(pollInterval.current);
    };
  }, [requestId]);

  if (loading) {
    return (
      <div className={className}>
        <div className="text-center py-12">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-[#6c8aff]/10 flex items-center justify-center">
            <MessageCircle size={24} className="text-[#6c8aff] animate-pulse" />
          </div>
          <p className="text-gray-500 text-sm">{t('quickRequest.live.waiting')}</p>
        </div>
      </div>
    );
  }

  if (responses.length === 0) {
    return (
      <div className={className}>
        <div className="text-center py-12">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-amber-500/10 flex items-center justify-center">
            <Bell size={32} className="text-amber-500 animate-pulse" />
          </div>
          <h3 className="font-semibold text-gray-900 mb-1">{t('quickRequest.live.noResponses')}</h3>
          <p className="text-gray-500 text-sm">{t('quickRequest.live.mastersNotified')}</p>
          <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-gray-500">
            <span className="w-1.5 h-1.5 bg-[#22c55e] rounded-full animate-pulse" />
            {t('quickRequest.live.liveUpdates')}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-900">
          {t('quickRequest.live.responses')} ({responses.length})
        </h3>
        <div className="flex items-center gap-1.5 text-xs text-gray-500">
          <span className="w-1.5 h-1.5 bg-[#22c55e] rounded-full animate-pulse" />
          {t('quickRequest.live.liveUpdates')}
        </div>
      </div>

      <div className="space-y-3">
        {responses.map((response) => {
          const provider = (response as any).provider;
          const user = provider?.user;
          const isNew = newResponseIds.has(response.id);

          return (
            <div
              key={response.id}
              className={`bg-white rounded-2xl border p-4 transition-all duration-300 ${
                isNew
                  ? 'border-[#6c8aff] shadow-md ring-2 ring-[#6c8aff]/20 animate-slide-up'
                  : 'border-gray-200 hover:border-gray-300 hover:shadow-lg'
              }`}
            >
              <div className="flex items-start gap-3">
                {/* Provider avatar */}
                <div className="w-10 h-10 rounded-full bg-[#f3f4f6] flex-shrink-0 overflow-hidden">
                  {user?.avatar_url ? (
                    <img src={user.avatar_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-500 text-sm font-bold">
                      {user?.full_name?.[0] || '?'}
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Link
                      href={`/providers/${provider?.id}`}
                      className="font-semibold text-gray-900 hover:text-[#6c8aff] truncate transition-colors duration-300"
                    >
                      {user?.full_name || t('common.anonymous')}
                    </Link>
                    {provider?.rating > 0 && (
                      <span className="text-xs text-gray-500 flex items-center gap-0.5">
                        <span className="text-yellow-400">★</span>
                        {Number(provider.rating).toFixed(1)}
                        <span className="text-gray-500">({provider.reviews_count})</span>
                      </span>
                    )}
                    {isNew && (
                      <span className="text-xs bg-[#6c8aff]/10 text-[#6c8aff] px-2 py-0.5 rounded-full font-medium">
                        {t('quickRequest.live.new')}
                      </span>
                    )}
                  </div>

                  {provider?.title && (
                    <p className="text-xs text-gray-500 mb-2">{provider.title}</p>
                  )}

                  <p className="text-sm text-gray-900 mb-3">{response.message}</p>

                  {/* Price and time */}
                  <div className="flex items-center gap-4 text-sm">
                    {response.price != null && (
                      <span className="font-bold text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-2xl">
                        {response.price} €
                      </span>
                    )}
                    {response.estimated_time && (
                      <span className="text-gray-500 flex items-center gap-1">
                        <Clock size={14} />
                        {response.estimated_time}
                      </span>
                    )}
                    <span className="text-gray-600 text-xs ml-auto">
                      {formatRelativeTime(response.created_at)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
