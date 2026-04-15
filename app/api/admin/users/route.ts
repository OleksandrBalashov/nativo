import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';

export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createServerClient();
    const adminClient = createAdminClient();

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: userProfile } = await adminClient.from('users').select('is_admin').eq('id', user.id).single();
    if (!userProfile?.is_admin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { userId, is_admin } = await request.json();
    if (!userId || typeof is_admin !== 'boolean') {
      return NextResponse.json({ error: 'Missing userId or is_admin' }, { status: 400 });
    }

    // Prevent removing own admin
    if (userId === user.id && !is_admin) {
      return NextResponse.json({ error: 'Cannot remove your own admin status' }, { status: 400 });
    }

    const { error } = await adminClient.from('users').update({ is_admin }).eq('id', userId);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Toggle admin error:', error);
    return NextResponse.json({ error: error.message || 'Internal error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createServerClient();
    const adminClient = createAdminClient();

    // Check if user is admin
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: userProfile } = await adminClient.from('users').select('is_admin').eq('id', user.id).single();
    if (!userProfile?.is_admin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { userId } = await request.json();
    if (!userId) {
      return NextResponse.json({ error: 'Missing userId' }, { status: 400 });
    }

    // Prevent self-deletion
    if (userId === user.id) {
      return NextResponse.json({ error: 'Cannot delete yourself' }, { status: 400 });
    }

    // Production DB may not have ON DELETE CASCADE on all FKs,
    // so we manually delete all related data in dependency order.

    // 1. Get user's provider IDs
    const { data: providers } = await adminClient
      .from('providers').select('id').eq('user_id', userId);
    const providerIds = (providers || []).map(p => p.id);

    // 2. Get user's conversation IDs
    const { data: convos } = await adminClient
      .from('conversations').select('id')
      .or(`participant_1.eq.${userId},participant_2.eq.${userId}`);
    const convoIds = (convos || []).map(c => c.id);

    // 3. Delete messages in user's conversations
    if (convoIds.length > 0) {
      await adminClient.from('messages').delete().in('conversation_id', convoIds);
    }

    // 4. Delete conversations
    if (convoIds.length > 0) {
      await adminClient.from('conversations').delete().in('id', convoIds);
    }

    // 5. Delete provider-dependent data
    if (providerIds.length > 0) {
      await adminClient.from('response_limits').delete().in('provider_id', providerIds);
      await adminClient.from('promoted_listings').delete().in('provider_id', providerIds);
      await adminClient.from('google_reviews').delete().in('provider_id', providerIds);

      // Get review IDs for reports cleanup
      const { data: providerReviews } = await adminClient
        .from('reviews').select('id').in('provider_id', providerIds);
      const providerReviewIds = (providerReviews || []).map(r => r.id);
      if (providerReviewIds.length > 0) {
        await adminClient.from('reports').delete().in('review_id', providerReviewIds);
      }
      await adminClient.from('reviews').delete().in('provider_id', providerIds);

      await adminClient.from('favorites').delete().in('provider_id', providerIds);
      await adminClient.from('bookings').delete().in('provider_id', providerIds);

      // Escrow/disputes chain
      const { data: escrows } = await adminClient
        .from('escrow_transactions').select('id').in('provider_id', providerIds);
      const escrowIds = (escrows || []).map(e => e.id);
      if (escrowIds.length > 0) {
        await adminClient.from('disputes').delete().in('escrow_id', escrowIds);
        await adminClient.from('escrow_transactions').delete().in('id', escrowIds);
      }

      await adminClient.from('responses').delete().in('provider_id', providerIds);
      await adminClient.from('referrals').delete().in('provider_id', providerIds);
      await adminClient.from('providers').delete().in('id', providerIds);
    }

    // 6. Delete user-dependent data
    // Reviews by this user
    const { data: userReviews } = await adminClient
      .from('reviews').select('id').eq('user_id', userId);
    const userReviewIds = (userReviews || []).map(r => r.id);
    if (userReviewIds.length > 0) {
      await adminClient.from('reports').delete().in('review_id', userReviewIds);
    }
    await adminClient.from('reviews').delete().eq('user_id', userId);

    await adminClient.from('favorites').delete().eq('user_id', userId);
    await adminClient.from('notifications').delete().eq('user_id', userId);
    await adminClient.from('reports').delete().eq('reporter_id', userId);
    await adminClient.from('bookings').delete().eq('user_id', userId);
    await adminClient.from('push_subscriptions').delete().eq('user_id', userId);
    await adminClient.from('user_contacts').delete().or(`user_id.eq.${userId},contact_id.eq.${userId}`);
    await adminClient.from('referrals').delete().or(`referrer_id.eq.${userId},referred_id.eq.${userId}`);
    await adminClient.from('escrow_transactions').delete().eq('client_id', userId);
    await adminClient.from('disputes').delete().eq('opened_by', userId);
    await adminClient.from('requests').delete().eq('user_id', userId);
    await adminClient.from('messages').delete().eq('sender_id', userId);

    // 7. Nullify SET NULL references
    await adminClient.from('bookings').update({ cancelled_by: null }).eq('cancelled_by', userId);
    await adminClient.from('disputes').update({ admin_id: null }).eq('admin_id', userId);
    await adminClient.from('pages').update({ updated_by: null }).eq('updated_by', userId);
    await adminClient.from('email_log').update({ sent_by: null }).eq('sent_by', userId);

    // 8. Delete from public.users
    const { error: deleteError } = await adminClient.from('users').delete().eq('id', userId);
    if (deleteError) {
      console.error('Error deleting public user:', deleteError);
      return NextResponse.json({ error: deleteError.message }, { status: 500 });
    }

    // 9. Delete from auth.users (may not exist for orphaned public records)
    const { error: authError } = await adminClient.auth.admin.deleteUser(userId);
    if (authError) {
      const isNotFound = authError.message?.toLowerCase().includes('not found') || authError.status === 404;
      if (!isNotFound) {
        console.error('Error deleting auth user:', authError);
        return NextResponse.json({ error: authError.message }, { status: 500 });
      }
      console.log('[delete-user] Auth user not found (orphaned record), skipping:', userId);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete user error:', error);
    return NextResponse.json({ error: error.message || 'Internal error' }, { status: 500 });
  }
}
