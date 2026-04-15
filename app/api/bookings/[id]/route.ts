import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';

// PATCH - Update booking status (confirm, cancel)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Validate UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(id)) {
      return NextResponse.json({ error: 'Invalid booking ID' }, { status: 400 });
    }

    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { action, cancellation_reason } = body;

    const validActions = ['confirm', 'cancel', 'complete'];
    if (!action || !validActions.includes(action)) {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

    // Get booking
    const { data: booking, error: bookingError } = await (supabase as any)
      .from('bookings')
      .select(`
        *,
        provider:providers!bookings_provider_id_fkey(id, user_id, title)
      `)
      .eq('id', id)
      .single();

    if (bookingError || !booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    const isProvider = booking.provider?.user_id === user.id;
    const isClient = booking.user_id === user.id;

    if (!isProvider && !isClient) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    let updateData: any = { updated_at: new Date().toISOString() };
    let notificationData: any = null;

    switch (action) {
      case 'confirm':
        if (!isProvider) {
          return NextResponse.json({ error: 'Only provider can confirm' }, { status: 403 });
        }
        if (booking.status !== 'pending') {
          return NextResponse.json({ error: 'Can only confirm pending bookings' }, { status: 400 });
        }
        updateData.status = 'confirmed';
        updateData.confirmed_at = new Date().toISOString();

        notificationData = {
          user_id: booking.user_id,
          type: 'booking_confirmed',
          title: 'Бронювання підтверджено',
          message: `Ваше бронювання на ${new Date(booking.booking_date).toLocaleDateString('uk-UA')} підтверджено`,
          data: { booking_id: id },
          link: '/bookings',
        };
        break;

      case 'cancel':
        if (booking.status === 'cancelled' || booking.status === 'completed') {
          return NextResponse.json({ error: 'Cannot cancel this booking' }, { status: 400 });
        }
        updateData.status = 'cancelled';
        updateData.cancelled_at = new Date().toISOString();
        updateData.cancelled_by = user.id;
        updateData.cancellation_reason = cancellation_reason || null;

        const notifyUserId = isClient ? booking.provider?.user_id : booking.user_id;
        notificationData = {
          user_id: notifyUserId,
          type: 'booking_cancelled',
          title: 'Бронювання скасовано',
          message: `Бронювання на ${new Date(booking.booking_date).toLocaleDateString('uk-UA')} було скасовано`,
          data: { booking_id: id, cancelled_by: isClient ? 'client' : 'provider' },
          link: '/bookings',
        };
        break;

      case 'complete':
        if (!isProvider) {
          return NextResponse.json({ error: 'Only provider can complete' }, { status: 403 });
        }
        if (booking.status !== 'confirmed') {
          return NextResponse.json({ error: 'Can only complete confirmed bookings' }, { status: 400 });
        }
        updateData.status = 'completed';

        // Check if this client has had a previous completed booking with this provider
        const { count: prevCount } = await (supabase as any)
          .from('bookings')
          .select('id', { count: 'exact', head: true })
          .eq('provider_id', booking.provider_id)
          .eq('user_id', booking.user_id)
          .eq('status', 'completed')
          .neq('id', id);
        updateData.is_first_booking = (prevCount ?? 0) === 0;

        notificationData = {
          user_id: booking.user_id,
          type: 'booking_completed',
          title: 'Послуга виконана',
          message: `Бронювання на ${new Date(booking.booking_date).toLocaleDateString('uk-UA')} позначено як виконане`,
          data: { booking_id: id, provider_id: booking.provider_id },
          link: '/bookings',
        };
        break;

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

    // Update booking (atomic status check to prevent race conditions)
    const { error: updateError } = await (supabase as any)
      .from('bookings')
      .update(updateData)
      .eq('id', id)
      .eq('status', booking.status);

    if (updateError) {
      console.error('Error updating booking:', updateError);
      return NextResponse.json({ error: 'Помилка оновлення бронювання' }, { status: 500 });
    }

    // Send notification
    if (notificationData) {
      await supabase.from('notifications').insert(notificationData);
    }

    return NextResponse.json({ success: true, status: updateData.status });
  } catch (error) {
    console.error('Booking update error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// GET - Get single booking details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(id)) {
      return NextResponse.json({ error: 'Invalid booking ID' }, { status: 400 });
    }

    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: booking, error } = await (supabase as any)
      .from('bookings')
      .select(`
        *,
        user:users!bookings_user_id_fkey(id, full_name, email, avatar_url),
        provider:providers!bookings_provider_id_fkey(
          id,
          title,
          user_id,
          user:users!providers_user_id_fkey(full_name, email, avatar_url)
        )
      `)
      .eq('id', id)
      .single();

    if (error || !booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    // Check access
    const isProvider = booking.provider?.user_id === user.id;
    const isClient = booking.user_id === user.id;

    if (!isProvider && !isClient) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    return NextResponse.json({ booking });
  } catch (error) {
    console.error('Booking fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
