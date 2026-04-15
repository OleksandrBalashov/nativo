'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { formatRelativeTime } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'
import { useUnreadCount } from '@/components/providers/UnreadCountProvider'
import { NotificationListSkeleton } from '@/components/ui/skeleton'
import { Bell, ArrowLeft } from 'lucide-react'

interface Notification {
  id: string
  type: string
  title: string
  message: string
  link: string | null
  is_read: boolean
  created_at: string
  title_key?: string | null
  message_key?: string | null
  params?: Record<string, string | number> | null
}

const notificationIcons: Record<string, string> = {
  new_message: '💬',
  new_response: '📝',
  new_review: '⭐',
  response_accepted: '✅',
  request_completed: '🎉',
  request_cancelled: '❌',
  new_request: '📋',
  provider_verified: '✓',
  system: '📢',
}

export default function NotificationsPage() {
  const router = useRouter()
  const supabase = createClient()
  const { t } = useTranslation()
  const { refreshNotifications } = useUnreadCount()

  const [loading, setLoading] = useState(true)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)

  // Helper to get translated notification text
  const getNotificationText = (notification: Notification, field: 'title' | 'message') => {
    const key = field === 'title' ? notification.title_key : notification.message_key
    const fallback = field === 'title' ? notification.title : notification.message

    if (key) {
      return t(key, notification.params || {})
    }
    return fallback
  }

  useEffect(() => {
    loadNotifications()
  }, [])

  async function loadNotifications() {
    try {
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }

      const res = await fetch('/api/notifications')
      if (!res.ok) {
        if (res.status === 401) {
          router.push('/login')
          return
        }
        throw new Error('Failed to load notifications')
      }

      const data = await res.json()
      // Filter out new_message notifications (they're shown on /messages page)
      const filteredNotifications = (data.notifications || []).filter(
        (n: Notification) => n.type !== 'new_message'
      )
      setNotifications(filteredNotifications)
      setUnreadCount(data.unread_count || 0)
    } catch (error) {
      console.error('Error loading notifications:', error)
    } finally {
      setLoading(false)
    }
  }

  async function markAllAsRead() {
    try {
      const res = await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mark_all: true }),
      })
      if (res.ok) {
        setNotifications(
          notifications.map((n) => ({ ...n, is_read: true }))
        )
        setUnreadCount(0)
        refreshNotifications()
      }
    } catch (error) {
      console.error('Error marking notifications as read:', error)
    }
  }

  async function markAsRead(notificationId: string) {
    try {
      const res = await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notification_ids: [notificationId] }),
      })
      if (res.ok) {
        setNotifications(
          notifications.map((n) =>
            n.id === notificationId ? { ...n, is_read: true } : n
          )
        )
        setUnreadCount(Math.max(0, unreadCount - 1))
        refreshNotifications()
      }
    } catch (error) {
      console.error('Error marking notification as read:', error)
    }
  }

  if (loading) {
    return <NotificationListSkeleton />
  }

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <button
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors mb-4"
          >
            <ArrowLeft size={16} />
            {t('common.back')}
          </button>
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            <Bell size={16} className="mr-2" />
            {t('notifications.title')}
          </span>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{t('notifications.title')}</h1>
              {unreadCount > 0 && (
                <p className="text-gray-500 mt-2 text-lg">
                  {t('notifications.unreadCount', { count: unreadCount })}
                </p>
              )}
            </div>
            {unreadCount > 0 && (
              <Button variant="outline" onClick={markAllAsRead} className="rounded-xl">
                {t('notifications.markAllRead')}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="min-h-[50vh]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="max-w-4xl mx-auto">
            {notifications.length === 0 ? (
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl text-center py-12 px-6">
                <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gray-100 flex items-center justify-center">
                  <Bell size={40} className="text-gray-600" />
                </div>
                <h3 className="text-xl font-semibold text-[#111827] mb-2">
                  {t('notifications.noNotifications')}
                </h3>
                <p className="text-gray-500">
                  {t('notifications.noNotificationsDesc')}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {notifications.map((notification) => (
                  <div
                    key={notification.id}
                    className={`bg-white border shadow-sm rounded-2xl p-4 transition-all duration-500 hover:border-gray-300 ${
                      !notification.is_read ? 'border-l-4 border-l-[#6c8aff] border-t-gray-200 border-r-gray-200 border-b-gray-200' : 'border-gray-200'
                    }`}
                    {...(!notification.is_read ? { 'aria-label': 'Unread' } : {})}
                  >
                    <div className="flex items-start gap-3">
                      <div className="text-2xl">
                        {notificationIcons[notification.type] || '📢'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className={`font-medium ${!notification.is_read ? 'text-[#111827]' : 'text-gray-500'}`}>
                            {getNotificationText(notification, 'title')}
                          </h3>
                          <span className="text-xs text-gray-600 whitespace-nowrap">
                            {formatRelativeTime(new Date(notification.created_at))}
                          </span>
                        </div>
                        <p className="text-sm text-gray-500 mt-1">
                          {getNotificationText(notification, 'message')}
                        </p>
                        <div className="flex items-center gap-3 mt-3">
                          {notification.link && (
                            <Link
                              href={notification.link}
                              onClick={() => !notification.is_read && markAsRead(notification.id)}
                              className="text-sm text-[#5b7eff] hover:text-[#6c8aff]"
                            >
                              {t('notifications.view')}
                            </Link>
                          )}
                          {!notification.is_read && (
                            <button
                              onClick={() => markAsRead(notification.id)}
                              className="text-sm text-gray-500 hover:text-gray-600"
                            >
                              {t('notifications.markAsRead')}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
