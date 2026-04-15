import { createAdminClient } from '@/lib/supabase/server'
import { notifyUser, type NotificationPayload } from './notifications'

// Notification types that should be sent immediately (time-sensitive)
const IMMEDIATE_TYPES = ['new_message', 'response_accepted', 'verification_approved', 'verification_rejected']

// Preferred notification hours by default (9:00 - 21:00 local time)
const DEFAULT_ACTIVE_START = 9
const DEFAULT_ACTIVE_END = 21

// Timezone offset for European regions (CET = UTC+1)
const DEFAULT_TZ_OFFSET = 1

/**
 * Smart notification sender that decides whether to send immediately or queue
 * based on notification urgency and user's preferred active hours.
 */
export async function smartNotify(payload: NotificationPayload) {
  // Immediate types always go through right away
  if (IMMEDIATE_TYPES.includes(payload.type)) {
    return notifyUser(payload)
  }

  // Check if user is in their active hours
  const isActive = await isUserInActiveHours(payload.userId)

  if (isActive) {
    return notifyUser(payload)
  }

  // Queue for later delivery
  return queueNotification(payload)
}

async function isUserInActiveHours(userId: string): Promise<boolean> {
  const admin = createAdminClient()

  // Check user's preferred notification hours
  const { data: prefs } = await admin
    .from('users')
    .select('timezone_offset, notification_active_start, notification_active_end, last_active_at')
    .eq('id', userId)
    .single() as { data: { timezone_offset?: number; notification_active_start?: number; notification_active_end?: number; last_active_at?: string } | null }

  const tzOffset = prefs?.timezone_offset ?? DEFAULT_TZ_OFFSET
  const activeStart = prefs?.notification_active_start ?? DEFAULT_ACTIVE_START
  const activeEnd = prefs?.notification_active_end ?? DEFAULT_ACTIVE_END

  // Get current hour in user's timezone
  const now = new Date()
  const userHour = (now.getUTCHours() + tzOffset + 24) % 24

  // Check if within active hours
  if (activeStart <= activeEnd) {
    return userHour >= activeStart && userHour < activeEnd
  }
  // Handle overnight range (e.g. 22:00 - 06:00)
  return userHour >= activeStart || userHour < activeEnd
}

async function queueNotification(payload: NotificationPayload) {
  const admin = createAdminClient()

  await admin.from('queued_notifications').insert({
    user_id: payload.userId,
    type: payload.type,
    title: payload.title,
    message: payload.message,
    link: payload.link || null,
    title_key: payload.titleKey || null,
    message_key: payload.messageKey || null,
    params: payload.params || null,
    scheduled_for: getNextActiveTime(DEFAULT_ACTIVE_START, DEFAULT_TZ_OFFSET),
  } as never)
}

function getNextActiveTime(activeStart: number, tzOffset: number): string {
  const now = new Date()
  const userHour = (now.getUTCHours() + tzOffset + 24) % 24

  // If it's before active start today, schedule for active start today
  if (userHour < activeStart) {
    const target = new Date(now)
    target.setUTCHours(activeStart - tzOffset, 0, 0, 0)
    return target.toISOString()
  }

  // Otherwise schedule for next day's active start
  const target = new Date(now)
  target.setDate(target.getDate() + 1)
  target.setUTCHours(activeStart - tzOffset, 0, 0, 0)
  return target.toISOString()
}
