import { NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';

/**
 * POST /api/admin/users/cleanup-orphans
 * Finds all public.users records that have no matching auth.users entry,
 * and deletes them. Returns the list of deleted orphaned records.
 */
export async function POST() {
  try {
    const supabase = await createServerClient();
    const adminClient = createAdminClient();

    // Check caller is admin
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { data: profile } = await adminClient.from('users').select('is_admin').eq('id', user.id).single();
    if (!profile?.is_admin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // 1. Collect all auth user IDs by paginating
    const authIds = new Set<string>();
    let page = 1;
    const perPage = 1000;
    while (true) {
      const { data: { users: batch }, error } = await adminClient.auth.admin.listUsers({ page, perPage });
      if (error || !batch || batch.length === 0) break;
      batch.forEach(u => authIds.add(u.id));
      if (batch.length < perPage) break;
      page++;
      if (page > 100) break; // safety cap: 100k users
    }

    // 2. Get all public.users records
    const { data: publicUsers, error: pubError } = await adminClient
      .from('users')
      .select('id, email, full_name, created_at');
    if (pubError) {
      return NextResponse.json({ error: pubError.message }, { status: 500 });
    }

    // 3. Find orphans
    const orphans = (publicUsers || []).filter(u => !authIds.has(u.id));

    if (orphans.length === 0) {
      return NextResponse.json({ deleted: [], count: 0 });
    }

    // 4. Delete each orphan's public record
    const orphanIds = orphans.map(o => o.id);
    const { error: deleteError } = await adminClient.from('users').delete().in('id', orphanIds);
    if (deleteError) {
      return NextResponse.json({ error: deleteError.message }, { status: 500 });
    }

    console.log(`[cleanup-orphans] Deleted ${orphans.length} orphaned public.users records:`, orphanIds);

    return NextResponse.json({
      deleted: orphans.map(o => ({ id: o.id, email: o.email, full_name: o.full_name })),
      count: orphans.length,
    });
  } catch (error: any) {
    console.error('[cleanup-orphans] Error:', error);
    return NextResponse.json({ error: error.message || 'Internal error' }, { status: 500 });
  }
}
