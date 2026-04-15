// Service Worker for Push Notifications
// This file should be placed in /public/sw.js

const CACHE_NAME = "nativo-v1";

// Install event
self.addEventListener("install", (event) => {
  console.log("[SW] Installing service worker...");
  self.skipWaiting();
});

// Activate event
self.addEventListener("activate", (event) => {
  console.log("[SW] Activating service worker...");
  event.waitUntil(self.clients.claim());
});

// Push event - received push notification
self.addEventListener("push", (event) => {
  console.log("[SW] Push received:", event);

  let data = {
    title: "Nativo",
    body: "Нове сповіщення",
    icon: "/icon-192.png",
    badge: "/icon-72.png",
    tag: "default",
    url: "/",
  };

  if (event.data) {
    try {
      data = { ...data, ...event.data.json() };
    } catch (e) {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: data.icon,
    badge: data.badge,
    tag: data.tag,
    data: { url: data.url },
    vibrate: [100, 50, 100],
    actions: [
      { action: "open", title: "Відкрити" },
      { action: "close", title: "Закрити" },
    ],
    requireInteraction: true,
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

// Notification click event
self.addEventListener("notificationclick", (event) => {
  console.log("[SW] Notification clicked:", event);

  event.notification.close();

  // Track notification interaction
  const trackData = {
    notification_id: event.notification.data?.notification_id || null,
    event_type: event.action === "close" ? "dismiss" : "click",
    user_id: event.notification.data?.user_id || null,
  };
  if (trackData.user_id) {
    fetch("/api/notifications/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(trackData),
    }).catch(() => {});
  }

  if (event.action === "close") {
    return;
  }

  const url = event.notification.data?.url || "/";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        // Try to focus existing window
        for (const client of clientList) {
          if (client.url.includes(self.location.origin) && "focus" in client) {
            client.navigate(url);
            return client.focus();
          }
        }
        // Open new window if no existing one
        if (self.clients.openWindow) {
          return self.clients.openWindow(url);
        }
      }),
  );
});

// Notification close event
self.addEventListener("notificationclose", (event) => {
  console.log("[SW] Notification closed:", event);
});

// Background sync (for offline message sending)
self.addEventListener("sync", (event) => {
  console.log("[SW] Sync event:", event.tag);

  if (event.tag === "send-message") {
    event.waitUntil(syncMessages());
  }
});

async function syncMessages() {
  // Implementation for syncing offline messages
  console.log("[SW] Syncing messages...");
}
