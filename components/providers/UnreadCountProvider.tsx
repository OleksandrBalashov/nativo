'use client';

import { createContext, useState, useContext, useCallback, type ReactNode } from 'react';

interface UnreadCountContextValue {
  unreadMessagesCount: number;
  unreadNotificationsCount: number;
  decrementMessages: (count: number) => void;
  refreshMessages: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
}

const UnreadCountContext = createContext<UnreadCountContextValue | null>(null);

interface Props {
  children: ReactNode;
  initialMessages?: number;
  initialNotifications?: number;
}

export function UnreadCountProvider({ children, initialMessages = 0, initialNotifications = 0 }: Props) {
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(initialMessages);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(initialNotifications);

  const decrementMessages = useCallback((count: number) => {
    setUnreadMessagesCount(prev => Math.max(0, prev - count));
  }, []);

  const refreshMessages = useCallback(async () => {
    try {
      const res = await fetch('/api/conversations/unread-count');
      if (res.ok) {
        const data = await res.json();
        setUnreadMessagesCount(data.unreadCount || 0);
      }
    } catch {}
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications?unread=true&limit=1');
      if (res.ok) {
        const data = await res.json();
        setUnreadNotificationsCount(data.unread_count || 0);
      }
    } catch {}
  }, []);

  return (
    <UnreadCountContext.Provider value={{
      unreadMessagesCount,
      unreadNotificationsCount,
      decrementMessages,
      refreshMessages,
      refreshNotifications,
    }}>
      {children}
    </UnreadCountContext.Provider>
  );
}

export function useUnreadCount() {
  const context = useContext(UnreadCountContext);
  if (!context) {
    return {
      unreadMessagesCount: 0,
      unreadNotificationsCount: 0,
      decrementMessages: () => {},
      refreshMessages: async () => {},
      refreshNotifications: async () => {},
    };
  }
  return context;
}
