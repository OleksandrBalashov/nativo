import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';

// POST - Create a new booking
export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { provider_id, booking_date, time_slot, service_description, notes } = body;

    // Validate required fields
    if (!provider_id || !booking_date) {
      return NextResponse.json(
        { error: 'provider_id and booking_date are required' },
        { status: 400 }
      );
    }

    // Check if provider exists and accepts bookings
    const { data: provider, error: providerError } = await (supabase as any)
      .from('providers')
      .select('id, user_id, title, accepts_bookings, instant_booking')
      .eq('id', provider_id)
      .single() as { data: { id: string; user_id: string; title: string; accepts_bookings: boolean; instant_booking: boolean } | null; error: any };

    if (providerError || !provider) {
      return NextResponse.json({ error: 'Provider not found' }, { status: 404 });
    }

    if (!provider.accepts_bookings) {
      return NextResponse.json(
        { error: 'Цей майстер не приймає онлайн-бронювання' },
        { status: 400 }
      );
    }

    // Can't book own service
    if (provider.user_id === user.id) {
      return NextResponse.json(
        { error: 'Ви не можете забронювати власну послугу' },
        { status: 400 }
      );
    }

    // Validate date format (YYYY-MM-DD)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(booking_date)) {
      return NextResponse.json(
        { error: 'Невірний формат дати' },
        { status: 400 }
      );
    }

    // Compare as strings to avoid timezone issues
    const todayStr = new Date().toISOString().split('T')[0];
    if (booking_date < todayStr) {
      return NextResponse.json(
        { error: 'Дата бронювання має бути в майбутньому' },
        { status: 400 }
      );
    }

    // Check if provider is available on this date
    const { data: availability } = await (supabase as any)
      .from('provider_availability')
      .select('is_available')
      .eq('provider_id', provider_id)
      .eq('date', booking_date)
      .single();

    if (availability && !availability.is_available) {
      return NextResponse.json(
        { error: 'Майстер недоступний у цей день' },
        { status: 400 }
      );
    }

    // Check for existing active bookings on the same date/time
    const { data: existingBooking } = await (supabase as any)
      .from('bookings')
      .select('id')
      .eq('provider_id', provider_id)
      .eq('booking_date', booking_date)
      .eq('time_slot', time_slot || 'flexible')
      .not('status', 'in', '("cancelled","rejected")')
      .maybeSingle();

    if (existingBooking) {
      return NextResponse.json(
        { error: 'Цей час вже зайнятий' },
        { status: 409 }
      );
    }

    // Determine booking status based on provider's instant booking setting
    const bookingStatus = provider.instant_booking ? 'confirmed' : 'pending';

    // Create booking
    const { data: booking, error } = await (supabase as any)
      .from('bookings')
      .insert({
        provider_id,
        user_id: user.id,
        booking_date,
        time_slot: time_slot || null,
        service_description: service_description || null,
        notes: notes || null,
        status: bookingStatus,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating booking:', error);
      return NextResponse.json({ error: 'Помилка створення бронювання' }, { status: 500 });
    }

    // Create notification for provider
    const notifTitle = bookingStatus === 'confirmed' ? 'Бронювання підтверджено' : 'Нове бронювання';
    const notifMessage = bookingStatus === 'confirmed'
      ? `Автоматично підтверджене бронювання на ${new Date(booking_date).toLocaleDateString('uk-UA')}`
      : `Нове бронювання на ${new Date(booking_date).toLocaleDateString('uk-UA')}`;

    await (supabase as any).from('notifications').insert({
      user_id: provider.user_id,
      type: 'new_booking',
      title: notifTitle,
      message: notifMessage,
      data: { booking_id: booking.id, provider_id },
      link: '/bookings',
    });

    return NextResponse.json({ success: true, booking }, { status: 201 });
  } catch (error) {
    console.error('Booking error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// GET - Get user's bookings
export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const url = new URL(request.url);
    const role = url.searchParams.get('role'); // 'client' or 'provider'
    const status = url.searchParams.get('status');

    let query;

    if (role === 'provider') {
      // First fetch the user's provider IDs
      const { data: myProviders } = await (supabase as any)
        .from('providers')
        .select('id')
        .eq('user_id', user.id);

      const providerIds = (myProviders || []).map((p: any) => p.id);

      if (providerIds.length === 0) {
        return NextResponse.json({ bookings: [] });
      }

      // Get bookings for provider's services
      query = (supabase as any)
        .from('bookings')
        .select(`
          *,
          user:users!bookings_user_id_fkey(id, full_name, avatar_url),
          provider:providers!bookings_provider_id_fkey(id, title)
        `)
        .in('provider_id', providerIds);
    } else {
      // Get user's own bookings
      query = (supabase as any)
        .from('bookings')
        .select(`
          *,
          provider:providers!bookings_provider_id_fkey(
            id,
            title,
            user:users!providers_user_id_fkey(full_name, avatar_url)
          )
        `)
        .eq('user_id', user.id);
    }

    if (status) {
      query = query.eq('status', status);
    }

    const { data, error } = await query.order('booking_date', { ascending: true });

    if (error) {
      console.error('Error fetching bookings:', error);
      return NextResponse.json({ error: 'Помилка отримання бронювань' }, { status: 500 });
    }

    return NextResponse.json({ bookings: data });
  } catch (error) {
    console.error('Bookings fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
