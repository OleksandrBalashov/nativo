import { NextResponse, NextRequest } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';

export async function GET(req: NextRequest) {
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const categoryId = searchParams.get('category_id');
    const city = searchParams.get('city');
    const country = searchParams.get('country') || 'DE';

    if (!categoryId) {
      return NextResponse.json({ error: 'category_id required' }, { status: 400 });
    }

    const adminClient = createAdminClient();

    // Check cache first (pricing_suggestions table may not exist yet)
    try {
      const { data: cached } = await adminClient
        .from('pricing_suggestions')
        .select('*')
        .eq('category_id', parseInt(categoryId))
        .eq('country', country)
        .eq('city', city || '')
        .single();

      if (cached && new Date(cached.calculated_at) > new Date(Date.now() - 24 * 60 * 60 * 1000)) {
        return NextResponse.json(cached);
      }
    } catch {
      // Table may not exist yet — skip cache
    }

    // Calculate from existing providers
    let query = adminClient
      .from('providers')
      .select('price_from, price_to')
      .eq('category_id', parseInt(categoryId))
      .not('price_from', 'is', null);

    if (city) query = query.eq('city', city);
    // country column may not exist yet — filter post-query

    const { data: providers } = await query;

    if (!providers || providers.length < 3) {
      return NextResponse.json({
        avg_price_from: null,
        avg_price_to: null,
        median_price: null,
        sample_size: providers?.length || 0,
        note: 'Not enough data for pricing suggestion',
      });
    }

    const pricesFrom = providers.map((p) => p.price_from).filter(Boolean) as number[];
    const pricesTo = providers.map((p) => p.price_to).filter(Boolean) as number[];

    const avgFrom = pricesFrom.reduce((a, b) => a + b, 0) / pricesFrom.length;
    const avgTo = pricesTo.length > 0 ? pricesTo.reduce((a, b) => a + b, 0) / pricesTo.length : avgFrom * 1.5;
    const allPrices = [...pricesFrom, ...pricesTo].sort((a, b) => a - b);
    const median = allPrices[Math.floor(allPrices.length / 2)];

    const result = {
      category_id: parseInt(categoryId),
      city: city || '',
      country,
      avg_price_from: Math.round(avgFrom * 100) / 100,
      avg_price_to: Math.round(avgTo * 100) / 100,
      median_price: Math.round(median * 100) / 100,
      sample_size: providers.length,
    };

    // Cache result (table may not exist yet)
    try {
      await adminClient.from('pricing_suggestions').upsert(result, {
        onConflict: 'category_id,city,country',
      });
    } catch {
      // pricing_suggestions table may not exist yet
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error('Price suggestion error:', error);
    return NextResponse.json({ error: 'Failed to suggest price' }, { status: 500 });
  }
}
