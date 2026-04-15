'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  isPushSupported,
  getNotificationPermission,
  requestNotificationPermission,
  subscribeToPush,
  unsubscribeFromPush,
  isSubscribedToPush,
  PushSubscriptionData,
} from '@/lib/push-notifications';
import { createClient } from '@/lib/supabase/client';

interface UsePushNotificationsResult {
  isSupported: boolean;
  permission: NotificationPermission | 'unsupported';
  isSubscribed: boolean;
  isLoading: boolean;
  error: string | null;
  subscribe: () => Promise<void>;
  unsubscribe: () => Promise<void>;
}

export function usePushNotifications(): UsePushNotificationsResult {
  const [isSupported, setIsSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('unsupported');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Check support and subscription status on mount
  useEffect(() => {
    const checkStatus = async () => {
      const supported = isPushSupported();
      setIsSupported(supported);
      setPermission(getNotificationPermission());

      if (supported) {
        const subscribed = await isSubscribedToPush();
        setIsSubscribed(subscribed);
      }

      setIsLoading(false);
    };

    checkStatus();
  }, []);

  // Save subscription to database
  const saveSubscription = useCallback(async (subscription: PushSubscriptionData) => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      throw new Error('User not authenticated');
    }

    // Save to push_subscriptions table
    const { error: dbError } = await (supabase as any).from('push_subscriptions').upsert(
      {
        user_id: user.id,
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: 'user_id,endpoint',
      }
    );

    if (dbError) {
      console.error('Failed to save subscription:', dbError);
      // Don't throw - subscription still works locally
    }
  }, []);

  // Remove subscription from database
  const removeSubscription = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      await (supabase as any).from('push_subscriptions').delete().eq('user_id', user.id);
    }
  }, []);

  const subscribe = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Request permission first
      const perm = await requestNotificationPermission();
      setPermission(perm);

      if (perm !== 'granted') {
        setError('Дозвіл на сповіщення не надано');
        return;
      }

      // Subscribe to push
      const subscription = await subscribeToPush();

      if (subscription) {
        await saveSubscription(subscription);
        setIsSubscribed(true);
      } else {
        setError('Не вдалося підписатися на сповіщення');
      }
    } catch (err: any) {
      setError(err.message || 'Помилка підписки на сповіщення');
      console.error('Subscribe error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [saveSubscription]);

  const unsubscribe = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const success = await unsubscribeFromPush();
      if (success) {
        await removeSubscription();
        setIsSubscribed(false);
      }
    } catch (err: any) {
      setError(err.message || 'Помилка відписки від сповіщень');
      console.error('Unsubscribe error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [removeSubscription]);

  return {
    isSupported,
    permission,
    isSubscribed,
    isLoading,
    error,
    subscribe,
    unsubscribe,
  };
}
