import { NextResponse } from 'next/server';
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
 * POST /api/calendar/sync
 *
 * Fetches the authenticated provider's Google Calendar events for the next
 * 30 days and upserts them into provider_busy_slots.
 */
export async function POST() {
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Fetch stored tokens
    const { data: userData, error: userError } = await (supabase as any)
      .from('users')
      .select('google_calendar_token, google_calendar_refresh_token, google_calendar_token_expiry, google_calendar_connected')
      .eq('id', user.id)
      .single();

    if (userError || !userData?.google_calendar_connected) {
      return NextResponse.json(
        { error: 'Google Calendar not connected' },
        { status: 400 },
      );
    }

    let accessToken: string = userData.google_calendar_token;

    // Refresh token if expired or close to expiry (within 60 s)
    const expiry = userData.google_calendar_token_expiry
      ? new Date(userData.google_calendar_token_expiry)
      : null;

    if (!expiry || expiry.getTime() - Date.now() < 60_000) {
      if (!userData.google_calendar_refresh_token) {
        return NextResponse.json(
          { error: 'No refresh token — please reconnect Google Calendar' },
          { status: 400 },
        );
      }

      const newToken = await refreshAccessToken(userData.google_calendar_refresh_token);
      if (!newToken) {
        return NextResponse.json(
          { error: 'Failed to refresh access token' },
          { status: 400 },
        );
      }

      accessToken = newToken;
      const newExpiry = new Date(Date.now() + 3600 * 1000).toISOString();

      await (supabase as any)
        .from('users')
        .update({ google_calendar_token: newToken, google_calendar_token_expiry: newExpiry })
        .eq('id', user.id);
    }

    // Fetch calendar events for the next 30 days
    const now = new Date();
    const until = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const calendarRes = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events?` +
      new URLSearchParams({
        timeMin: now.toISOString(),
        timeMax: until.toISOString(),
        singleEvents: 'true',
        orderBy: 'startTime',
        maxResults: '250',
      }),
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    if (!calendarRes.ok) {
      const errText = await calendarRes.text();
      console.error('Google Calendar API error:', errText);
      return NextResponse.json({ error: 'Failed to fetch calendar events' }, { status: 502 });
    }

    const calendarData = await calendarRes.json();
    const events: Array<{
      id: string;
      summary?: string;
      start: { dateTime?: string; date?: string };
      end: { dateTime?: string; date?: string };
      status?: string;
    }> = calendarData.items ?? [];

    // Filter out cancelled events
    const activeEvents = events.filter((e) => e.status !== 'cancelled');

    if (activeEvents.length === 0) {
      return NextResponse.json({ synced: 0 });
    }

    // Build upsert rows
    const rows = activeEvents
      .map((event) => {
        const startAt = event.start.dateTime ?? event.start.date;
        const endAt = event.end.dateTime ?? event.end.date;

        if (!startAt || !endAt) return null;

        return {
          user_id: user.id,
          start_at: startAt,
          end_at: endAt,
          title: event.summary ?? null,
          google_event_id: event.id,
        };
      })
      .filter(Boolean);

    // Delete stale slots (events removed from Google Calendar)
    const googleEventIds = rows.map((r: any) => r.google_event_id);
    await (supabase as any)
      .from('provider_busy_slots')
      .delete()
      .eq('user_id', user.id)
      .not('google_event_id', 'in', `(${googleEventIds.map(() => '?').join(',')})`)
      // Supabase JS v2: use filter
      .not('google_event_id', 'in', `(${googleEventIds.join(',')})`);

    // Upsert current events
    const { error: upsertError } = await (supabase as any)
      .from('provider_busy_slots')
      .upsert(rows, { onConflict: 'user_id,google_event_id' });

    if (upsertError) {
      console.error('Error upserting busy slots:', upsertError);
      return NextResponse.json({ error: 'Failed to save busy slots' }, { status: 500 });
    }

    return NextResponse.json({ synced: rows.length });
  } catch (err) {
    console.error('Calendar sync error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/**
 * GET /api/calendar/sync
 *
 * Returns the current connection status and busy slot count for the
 * authenticated user. Used by the settings page to show calendar status.
 */
export async function GET() {
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: userData } = await (supabase as any)
      .from('users')
      .select('google_calendar_connected, google_calendar_token_expiry')
      .eq('id', user.id)
      .single();

    const { count } = await (supabase as any)
      .from('provider_busy_slots')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id);

    return NextResponse.json({
      connected: userData?.google_calendar_connected ?? false,
      token_expiry: userData?.google_calendar_token_expiry ?? null,
      busy_slots_count: count ?? 0,
    });
  } catch (err) {
    console.error('Calendar status error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
