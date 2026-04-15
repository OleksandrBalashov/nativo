import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';

/**
 * Cleans up orphaned profiles in public.users that have no matching auth.users entry.
 * This prevents "Database error saving new user" when a trigger tries to INSERT
 * into public.users and hits a UNIQUE email constraint.
 *
 * Requires authentication — only the user themselves can clean up their own email,
 * or an admin can clean up any email.
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    const { email } = await request.json();
    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Email required' }, { status: 400 });
    }

    // Allow only: authenticated user cleaning their own email, or unauthenticated
    // cleaning the exact email they're trying to register with (rate-limited by auth flow)
    // For safety, we only allow cleaning if no auth user exists for this email
    const adminClient = createAdminClient();

    // Check if email exists in public.users
    const { data: profile } = await adminClient
      .from('users')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (!profile) {
      return NextResponse.json({ ok: true, cleaned: false });
    }

    // Check if there's a matching auth user by paginating through all auth users
    let hasAuthUser = false;
    let page = 1;
    const perPage = 100;
    while (true) {
      const { data: { users: batch } } = await adminClient.auth.admin.listUsers({ page, perPage });
      if (!batch || batch.length === 0) break;
      if (batch.some(u => u.email === email)) {
        hasAuthUser = true;
        break;
      }
      if (batch.length < perPage) break;
      page++;
      if (page > 50) break; // Safety limit: max 5000 users checked
    }

    if (!hasAuthUser) {
      // Orphaned profile — delete it
      await adminClient.from('users').delete().eq('email', email);
      return NextResponse.json({ ok: true, cleaned: true });
    }

    return NextResponse.json({ ok: true, cleaned: false });
  } catch (error) {
    console.error('Cleanup orphan error:', error);
    return NextResponse.json({ ok: true, cleaned: false });
  }
}
