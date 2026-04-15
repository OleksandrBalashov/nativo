import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';

/**
 * GET /api/providers/analytics/clients
 *
 * Returns new-vs-repeat client breakdown for the authenticated provider.
 *
 * Response shape:
 * {
 *   total_clients: number,    // unique clients with ≥1 completed booking
 *   new_clients: number,      // clients whose first booking was is_first_booking=true
 *   repeat_clients: number,   // clients with at least one repeat booking
 *   repeat_rate: number,      // percentage of repeat clients (0–100)
 *   total_bookings: number,   // total completed bookings
 *   repeat_bookings: number,  // completed bookings that are repeats
 * }
 */
export async function GET() {
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Find provider for this user
    const { data: provider } = await supabase
      .from('providers')
      .select('id')
      .eq('user_id', user.id)
      .single() as { data: { id: string } | null };

    if (!provider) {
      return NextResponse.json({
        total_clients: 0,
        new_clients: 0,
        repeat_clients: 0,
        repeat_rate: 0,
        total_bookings: 0,
        repeat_bookings: 0,
      });
    }

    // Fetch all completed bookings for this provider
    const { data: bookings } = await (supabase as any)
      .from('bookings')
      .select('user_id, is_first_booking')
      .eq('provider_id', provider.id)
      .eq('status', 'completed') as { data: Array<{ user_id: string; is_first_booking: boolean | null }> | null };

    if (!bookings || bookings.length === 0) {
      return NextResponse.json({
        total_clients: 0,
        new_clients: 0,
        repeat_clients: 0,
        repeat_rate: 0,
        total_bookings: 0,
        repeat_bookings: 0,
      });
    }

    // Aggregate per-client stats
    const clientMap = new Map<string, { hasFirst: boolean; hasRepeat: boolean }>();

    for (const b of bookings) {
      const entry = clientMap.get(b.user_id) ?? { hasFirst: false, hasRepeat: false };
      if (b.is_first_booking === true) entry.hasFirst = true;
      if (b.is_first_booking === false) entry.hasRepeat = true;
      clientMap.set(b.user_id, entry);
    }

    const clientValues = Array.from(clientMap.values());
    const totalClients = clientMap.size;
    // new_clients: clients who only have first bookings (never repeated)
    const newClients = clientValues.filter((c) => c.hasFirst && !c.hasRepeat).length;
    // repeat_clients: clients with at least one repeat booking
    const repeatClients = clientValues.filter((c) => c.hasRepeat).length;
    const repeatRate = totalClients > 0 ? Math.round((repeatClients / totalClients) * 100) : 0;

    const totalBookings = bookings.length;
    const repeatBookings = bookings.filter((b) => b.is_first_booking === false).length;

    return NextResponse.json({
      total_clients: totalClients,
      new_clients: newClients,
      repeat_clients: repeatClients,
      repeat_rate: repeatRate,
      total_bookings: totalBookings,
      repeat_bookings: repeatBookings,
    });
  } catch (error) {
    console.error('Client analytics error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
