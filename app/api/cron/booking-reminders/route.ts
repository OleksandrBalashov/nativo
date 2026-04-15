import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { notifyUser } from '@/lib/notifications';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type BookingRow = {
  id: string;
  booking_date: string;
  time_slot: string | null;
  service_description: string | null;
  user_id: string;
  provider_id: string;
};

type ProviderRow = {
  id: string;
  title: string;
  user_id: string;
};

export async function GET(request: NextRequest) {
  try {
    // Verify cron secret to prevent unauthorized access
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const adminClient = createAdminClient();

    // Get tomorrow's date in YYYY-MM-DD format (UTC)
    const tomorrow = new Date();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    // Also get today's date for same-day reminders
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];

    // Find confirmed bookings for today/tomorrow that haven't received reminders
    const { data, error } = await adminClient
      .from('bookings')
      .select('id, booking_date, time_slot, service_description, user_id, provider_id')
      .eq('status', 'confirmed')
      .is('reminder_sent_at', null)
      .in('booking_date', [todayStr, tomorrowStr]);

    if (error) {
      console.error('Error fetching bookings for reminders:', error);
      return NextResponse.json({ error: 'Database error' }, { status: 500 });
    }

    const bookings = (data || []) as BookingRow[];

    if (bookings.length === 0) {
      return NextResponse.json({ sent: 0, message: 'No reminders to send' });
    }

    // Get provider details for all bookings
    const providerIdSet = new Set<string>();
    for (const b of bookings) {
      providerIdSet.add(b.provider_id);
    }
    const providerIds = Array.from(providerIdSet);

    const { data: providerData } = await adminClient
      .from('providers')
      .select('id, title, user_id')
      .in('id', providerIds);

    const providers = (providerData || []) as ProviderRow[];
    const providerMap = new Map<string, ProviderRow>();
    for (const p of providers) {
      providerMap.set(p.id, p);
    }

    let sentCount = 0;

    for (const booking of bookings) {
      const provider = providerMap.get(booking.provider_id);
      if (!provider) continue;

      const isToday = booking.booking_date === todayStr;
      const timeLabel = formatTimeSlot(booking.time_slot);
      const dateLabel = isToday ? 'сьогодні' : 'завтра';

      // Notify the client (user who booked)
      await notifyUser({
        userId: booking.user_id,
        type: 'booking_reminder',
        title: `Нагадування про зустріч ${dateLabel}`,
        message: `Ваше бронювання у "${provider.title}" ${dateLabel}${timeLabel}. ${booking.service_description || ''}`.trim(),
        link: '/bookings',
      });

      // Notify the provider
      if (provider.user_id) {
        await notifyUser({
          userId: provider.user_id,
          type: 'booking_reminder',
          title: `Нагадування: бронювання ${dateLabel}`,
          message: `У вас заплановане бронювання ${dateLabel}${timeLabel}. ${booking.service_description || ''}`.trim(),
          link: '/bookings',
        });
      }

      // Mark reminder as sent
      await adminClient
        .from('bookings')
        .update({ reminder_sent_at: new Date().toISOString() })
        .eq('id', booking.id);

      sentCount++;
    }

    return NextResponse.json({
      sent: sentCount,
      message: `Sent reminders for ${sentCount} booking(s)`,
    });
  } catch (error) {
    console.error('Booking reminder cron error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

function formatTimeSlot(slot: string | null): string {
  if (!slot) return '';
  switch (slot) {
    case 'morning': return ', ранок (8:00–12:00)';
    case 'afternoon': return ', день (12:00–17:00)';
    case 'evening': return ', вечір (17:00–20:00)';
    case 'flexible': return ', гнучкий час';
    default: return `, ${slot}`;
  }
}
