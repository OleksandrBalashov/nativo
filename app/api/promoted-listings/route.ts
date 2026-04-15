import { NextResponse, NextRequest } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';

// POST - Create a promoted listing
export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { budget_weekly, target_categories, target_cities } = await req.json();

    if (!budget_weekly || budget_weekly < 5 || budget_weekly > 100) {
      return NextResponse.json({ error: 'Weekly budget must be between 5 and 100 EUR' }, { status: 400 });
    }

    // Get provider
    const { data: provider } = await supabase
      .from('providers')
      .select('id')
      .eq('user_id', user.id)
      .single() as { data: { id: number } | null };

    if (!provider) {
      return NextResponse.json({ error: 'Provider not found' }, { status: 404 });
    }

    // Check for existing active promotion (table may not exist yet)
    try {
      const { data: existing } = await supabase
        .from('promoted_listings')
        .select('id')
        .eq('provider_id', provider.id)
        .in('status', ['active', 'pending'])
        .single();

      if (existing) {
        return NextResponse.json({ error: 'Already have an active promotion' }, { status: 409 });
      }
    } catch {
      // Table may not exist yet — proceed
    }

    const endDate = new Date();
    endDate.setDate(endDate.getDate() + 7);

    const { data: listing, error } = await (supabase
      .from('promoted_listings') as any)
      .insert({
        provider_id: provider.id,
        budget_weekly,
        target_categories: target_categories || null,
        target_cities: target_cities || null,
        status: 'active',
        end_date: endDate.toISOString(),
      })
      .select()
      .single();

    if (error) throw error;

    // Mark provider as promoted
    await (supabase
      .from('providers') as any)
      .update({ is_promoted: true, promotion_boost: 1.5 })
      .eq('id', provider.id);

    return NextResponse.json(listing, { status: 201 });
  } catch (error) {
    console.error('Promotion error:', error);
    return NextResponse.json({ error: 'Failed to create promotion' }, { status: 500 });
  }
}

// GET - Get provider's promotions
export async function GET() {
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: provider } = await supabase
      .from('providers')
      .select('id')
      .eq('user_id', user.id)
      .single() as { data: { id: number } | null };

    if (!provider) {
      return NextResponse.json({ data: [] });
    }

    try {
      const { data: listings, error } = await supabase
        .from('promoted_listings')
        .select('*')
        .eq('provider_id', provider.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      return NextResponse.json({ data: listings || [] });
    } catch {
      // Table may not exist yet
      return NextResponse.json({ data: [] });
    }
  } catch (error) {
    console.error('Promotions fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch promotions' }, { status: 500 });
  }
}
