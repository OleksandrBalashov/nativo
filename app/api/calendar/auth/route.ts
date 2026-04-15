import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';

const SCOPES = [
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/calendar.events',
].join(' ');

/**
 * GET /api/calendar/auth
 *
 * Initiates the Google Calendar OAuth2 flow.
 * Redirects the authenticated provider to Google's consent screen.
 */
export async function GET() {
  // Read env vars at request time so tests can override them
  const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
  const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://nativo.eu';
  const REDIRECT_URI = `${APP_URL}/api/calendar/callback`;

  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!GOOGLE_CLIENT_ID) {
      return NextResponse.json(
        { error: 'Google Calendar not configured' },
        { status: 503 },
      );
    }

    // State param = base64(userId) to validate on callback
    const state = Buffer.from(user.id).toString('base64');

    const params = new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      redirect_uri: REDIRECT_URI,
      response_type: 'code',
      scope: SCOPES,
      access_type: 'offline',
      prompt: 'consent', // force refresh_token delivery every time
      state,
    });

    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
    return NextResponse.redirect(authUrl);
  } catch (error) {
    console.error('Calendar auth error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
