/**
 * PushNotificationManager
 *
 * Handles the full push notification lifecycle:
 * 1. Register device token when user is authenticated
 * 2. Listen for foreground notifications and show them
 * 3. Handle notification tap → navigate to the linked screen
 */
import { useEffect, useRef } from 'react';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useAuth } from '@/lib/auth';
import {
  registerForPushNotifications,
  addNotificationReceivedListener,
  addNotificationResponseListener,
} from '@/lib/notifications';

export function PushNotificationManager() {
  const { user } = useAuth();
  const registeredForRef = useRef<string | null>(null);

  // Register when user logs in (or changes)
  useEffect(() => {
    if (!user?.id) return;
    if (registeredForRef.current === user.id) return;

    registeredForRef.current = user.id;
    registerForPushNotifications(user.id).catch(() => {
      // Silently ignore — user may have denied permission
    });
  }, [user?.id]);

  // Listen for foreground notifications
  useEffect(() => {
    const sub = addNotificationReceivedListener(() => {
      // expo-notifications already shows the alert via setNotificationHandler
      // No additional action needed here unless we want custom logic
    });
    return () => sub.remove();
  }, []);

  // Listen for notification taps → deep-link navigation
  useEffect(() => {
    const sub = addNotificationResponseListener((response) => {
      const data = response.notification.request.content.data as Record<string, string> | undefined;
      const link = data?.link || data?.url;
      if (!link) return;

      // Strip the domain prefix if present (e.g., https://nativo.eu/requests/123 → /requests/123)
      const path = link.startsWith('http')
        ? '/' + link.split('/').slice(3).join('/')
        : link;

      // Navigate to the target screen
      try {
        router.push(path as any);
      } catch {
        // Ignore navigation errors (e.g., link to unknown route)
      }
    });
    return () => sub.remove();
  }, []);

  return null;
}
