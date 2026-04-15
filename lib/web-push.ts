import webPush from 'web-push';
import { createAdminClient } from '@/lib/supabase/server';

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || '';
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:support@nativo.eu';

// Configure VAPID keys only when available
if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  webPush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
}

export interface PushPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  url?: string;
}

/**
 * Send a web push notification to a specific user.
 * Fetches all their push subscriptions from the database and sends to each.
 * Automatically removes invalid/expired subscriptions.
 */
export async function sendWebPush(userId: string, payload: PushPayload): Promise<number> {
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    return 0;
  }

  const supabase = createAdminClient();

  const { data: subscriptions } = await supabase
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .eq('user_id', userId);

  if (!subscriptions || subscriptions.length === 0) {
    return 0;
  }

  const pushPayload = JSON.stringify({
    title: payload.title,
    body: payload.body,
    icon: payload.icon || '/icon-192.png',
    badge: payload.badge || '/icon-72.png',
    tag: payload.tag || 'nativo',
    url: payload.url || '/',
  });

  let sent = 0;
  const expiredIds: string[] = [];

  await Promise.allSettled(
    subscriptions.map(async (sub) => {
      try {
        await webPush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          pushPayload,
          { TTL: 60 * 60 } // 1 hour
        );
        sent++;
      } catch (err: any) {
        // 410 Gone or 404 = subscription expired/invalid
        if (err.statusCode === 410 || err.statusCode === 404) {
          expiredIds.push(sub.id);
        } else {
          console.error(`Web push failed for subscription ${sub.id}:`, err.statusCode || err.message);
        }
      }
    })
  );

  // Clean up expired subscriptions
  if (expiredIds.length > 0) {
    await supabase.from('push_subscriptions').delete().in('id', expiredIds);
  }

  return sent;
}

/**
 * Send web push notifications to multiple users.
 */
export async function sendWebPushToUsers(userIds: string[], payload: PushPayload): Promise<number> {
  let totalSent = 0;
  await Promise.allSettled(
    userIds.map(async (userId) => {
      const sent = await sendWebPush(userId, payload);
      totalSent += sent;
    })
  );
  return totalSent;
}
