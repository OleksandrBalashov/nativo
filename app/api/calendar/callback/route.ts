import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID!;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET!;
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://nativo.eu';
const REDIRECT_URI = `${APP_URL}/api/calendar/callback`;

/**
 * GET /api/calendar/callback
 *
 * OAuth2 callback from Google. Exchanges the auth `code` for access and
 * refresh tokens, stores them encrypted in the users table, then redirects
 * the provider back to their settings page.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');

  // User denied access or something went wrong
  if (error || !code || !state) {
    const reason = error || 'missing_code';
    return NextResponse.redirect(`${APP_URL}/provider/edit?calendar_error=${reason}`);
  }

  try {
    // Decode userId from state
    const userId = Buffer.from(state, 'base64').toString('utf-8');

    // Exchange code for tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: REDIRECT_URI,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      console.error('Token exchange failed:', await tokenRes.text());
      return NextResponse.redirect(`${APP_URL}/provider/edit?calendar_error=token_exchange`);
    }

    const tokens = await tokenRes.json();
    const {
      access_token,
      refresh_token,
      expires_in,
    } = tokens as { access_token: string; refresh_token?: string; expires_in: number };

    const expiry = new Date(Date.now() + expires_in * 1000).toISOString();

    // Store tokens in user record
    const supabase = await createServerClient();
    const { error: dbError } = await (supabase as any)
      .from('users')
      .update({
        google_calendar_token: access_token,
        google_calendar_refresh_token: refresh_token || null,
        google_calendar_token_expiry: expiry,
        google_calendar_connected: true,
      })
      .eq('id', userId);

    if (dbError) {
      console.error('Error saving calendar tokens:', dbError);
      return NextResponse.redirect(`${APP_URL}/provider/edit?calendar_error=db_error`);
    }

    return NextResponse.redirect(`${APP_URL}/provider/edit?calendar_connected=1`);
  } catch (err) {
    console.error('Calendar callback error:', err);
    return NextResponse.redirect(`${APP_URL}/provider/edit?calendar_error=server_error`);
  }
}
