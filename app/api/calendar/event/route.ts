import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID!;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET!;
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://nativo.eu';
const REDIRECT_URI = `${APP_URL}/api/calendar/callback`;

async function refreshAccessToken(refreshToken: string): Promise<string | null> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      redirect_uri: REDIRECT_URI,
      grant_type: 'refresh_token',
    }),
  });

  if (!res.ok) return null;

  const data = await res.json();
  return data.access_token ?? null;
}

/**
 * POST /api/calendar/event
 *
 * Creates a Google Calendar event for a confirmed booking.
 * Body: { booking_id: string }
 *
 * Fetches booking details, creates a Google Calendar event on the provider's
 * primary calendar, and stores the event ID on the booking row.
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { booking_id } = body as { booking_id?: string };

    if (!booking_id) {
      return NextResponse.json({ error: 'booking_id is required' }, { status: 400 });
    }

    // Fetch the booking
    const { data: booking, error: bookingError } = await (supabase as any)
      .from('bookings')
      .select(`
        id,
        scheduled_at,
        duration_hours,
        notes,
        provider_id,
        providers (
          title,
          users ( name, email )
        ),
        users ( name, email )
      `)
      .eq('id', booking_id)
      .single();

    if (bookingError || !booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    // Verify the current user is the provider
    const { data: provider } = await (supabase as any)
      .from('providers')
      .select('user_id')
      .eq('id', booking.provider_id)
      .single();

    if (!provider || provider.user_id !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Fetch provider's Google Calendar tokens
    const { data: userData } = await (supabase as any)
      .from('users')
      .select('google_calendar_token, google_calendar_refresh_token, google_calendar_token_expiry, google_calendar_connected')
      .eq('id', user.id)
      .single();

    if (!userData?.google_calendar_connected) {
      return NextResponse.json(
        { error: 'Google Calendar not connected', skipped: true },
        { status: 200 },
      );
    }

    let accessToken: string = userData.google_calendar_token;

    // Refresh if expired
    const expiry = userData.google_calendar_token_expiry
      ? new Date(userData.google_calendar_token_expiry)
      : null;

    if (!expiry || expiry.getTime() - Date.now() < 60_000) {
      if (!userData.google_calendar_refresh_token) {
        return NextResponse.json({ error: 'No refresh token' }, { status: 400 });
      }
      const newToken = await refreshAccessToken(userData.google_calendar_refresh_token);
      if (!newToken) {
        return NextResponse.json({ error: 'Failed to refresh token' }, { status: 400 });
      }
      accessToken = newToken;
      const newExpiry = new Date(Date.now() + 3600 * 1000).toISOString();
      await (supabase as any)
        .from('users')
        .update({ google_calendar_token: newToken, google_calendar_token_expiry: newExpiry })
        .eq('id', user.id);
    }

    // Build event time window
    const startAt = booking.scheduled_at
      ? new Date(booking.scheduled_at)
      : new Date();

    const durationMs = (booking.duration_hours ?? 1) * 60 * 60 * 1000;
    const endAt = new Date(startAt.getTime() + durationMs);

    const providerTitle = (booking.providers as any)?.title ?? 'Service';
    const clientName = (booking.users as any)?.name ?? 'Client';

    const eventBody = {
      summary: `Booking: ${providerTitle}`,
      description: [
        `Client: ${clientName}`,
        booking.notes ? `Notes: ${booking.notes}` : '',
        `Booking ID: ${booking_id}`,
        `View: ${APP_URL}/dashboard/bookings`,
      ]
        .filter(Boolean)
        .join('\n'),
      start: { dateTime: startAt.toISOString() },
      end: { dateTime: endAt.toISOString() },
    };

    const calRes = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(eventBody),
      },
    );

    if (!calRes.ok) {
      const errText = await calRes.text();
      console.error('Failed to create Google Calendar event:', errText);
      return NextResponse.json({ error: 'Failed to create event' }, { status: 502 });
    }

    const createdEvent = await calRes.json();

    // Optionally store the Google event ID on the booking (non-blocking)
    await (supabase as any)
      .from('bookings')
      .update({ google_calendar_event_id: createdEvent.id } as any)
      .eq('id', booking_id);

    return NextResponse.json({
      event_id: createdEvent.id,
      event_url: createdEvent.htmlLink,
    });
  } catch (err) {
    console.error('Calendar event error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
