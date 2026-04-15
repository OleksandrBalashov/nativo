'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';
import { useTranslation } from '@/lib/i18n';
import { useChat } from '@/components/providers/ChatProvider';

interface ContactProviderButtonProps {
  providerId: string;
  providerUserId: string;
  className?: string;
}

export function ContactProviderButton({ providerId, providerUserId, className }: ContactProviderButtonProps) {
  const router = useRouter();
  const supabase = createClient();
  const { t } = useTranslation();
  const { openNewChat } = useChat();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleContact() {
    setLoading(true);
    setError(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        router.push('/login?redirect=/providers/' + providerId);
        return;
      }

      if (user.id === providerUserId) {
        setError(t('messages.cannotMessageSelf'));
        return;
      }

      // Open chat widget on current page instead of navigating away
      await openNewChat(providerUserId);
    } catch (err) {
      console.error('Error starting conversation:', err);
      setError(err instanceof Error ? err.message : t('messages.errorStarting'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <Button
        className={className}
        size="lg"
        onClick={handleContact}
        disabled={loading}
      >
        {loading ? (
          <span className="flex items-center gap-2">
            <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            {t('common.loading')}
          </span>
        ) : (
          <>
            <svg className="w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            {t('providers.profile.contactButton')}
          </>
        )}
      </Button>
      {error && (
        <p className="mt-2 text-sm text-red-600">{error}</p>
      )}
    </div>
  );
}
