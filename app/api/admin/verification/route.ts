import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import { notifyUser } from '@/lib/notifications';

const VALID_STATUSES = ['approved', 'rejected'] as const;

export async function POST(request: NextRequest) {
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

    const body = await request.json();
    const { providerId, status, reason } = body;

    if (!providerId || !status) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Validate status value
    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json(
        { error: 'Status must be "approved" or "rejected"' },
        { status: 400 }
      );
    }

    // Get provider details using admin client
    const { data: provider, error: providerError } = await adminClient
      .from('providers')
      .select('user_id, title')
      .eq('id', providerId)
      .single();

    if (providerError || !provider) {
      return NextResponse.json({ error: 'Provider not found' }, { status: 404 });
    }

    // Update provider verification status using admin client
    const updateData: Record<string, any> = {
      verification_status: status,
      is_verified: status === 'approved',
      verification_reviewed_at: new Date().toISOString(),
    };

    if (status === 'rejected' && reason) {
      updateData.verification_rejection_reason = reason;
    } else {
      updateData.verification_rejection_reason = null;
    }

    const { error: updateError } = await adminClient
      .from('providers')
      .update(updateData)
      .eq('id', providerId);

    if (updateError) {
      console.error('Update error:', updateError);
      return NextResponse.json({ error: 'Failed to update' }, { status: 500 });
    }

    // Send multi-channel notification (in-app + email + Telegram)
    await notifyUser({
      userId: provider.user_id,
      type: 'verification',
      title: status === 'approved'
        ? 'Ваш профіль верифіковано!'
        : 'Верифікацію відхилено',
      message: status === 'approved'
        ? 'Вітаємо! Ваші документи перевірено, профіль отримав статус верифікованого/ої спеціаліста/ки.'
        : `Ваша заявка на верифікацію відхилена. Причина: ${reason || 'Не вказано'}`,
      link: '/provider/verification',
    });

    return NextResponse.json({ success: true, status });
  } catch (error) {
    console.error('Verification API error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
