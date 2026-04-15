import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';

const MIN_SAMPLES = 3;

interface PriceSuggestion {
  min: number;
  max: number;
  avg: number;
  median: number;
  sample_size: number;
  scope: 'local' | 'global'; // local = same city, global = whole platform
}

function calcStats(prices: number[]): Omit<PriceSuggestion, 'sample_size' | 'scope'> {
  const sorted = [...prices].sort((a, b) => a - b);
  const sum = sorted.reduce((s, p) => s + p, 0);
  const avg = Math.round(sum / sorted.length);
  const median = sorted[Math.floor(sorted.length / 2)];
  const min = Math.round(sorted[0] * 0.9);  // 10% below lowest
  const max = Math.round(sorted[sorted.length - 1] * 1.1); // 10% above highest
  return { min, max, avg, median };
}

/**
 * GET /api/providers/me/price-suggestion
 *
 * Returns a suggested price range for the current provider based on
 * historical completed bookings in the same category and city.
 *
 * Query params:
 *   category_id - required, number
 *   city - optional, city name for local comparison
 *   unit - price unit: hour | project | sqm | piece (default: hour)
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const categoryId = searchParams.get('category_id');
  const city = searchParams.get('city') || '';
  const unit = searchParams.get('unit') || 'hour';

  if (!categoryId) {
    return NextResponse.json({ error: 'category_id is required' }, { status: 400 });
  }

  const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Query providers with pricing info in the same category
    // We use provider.price_from as the market reference point
    let localQuery = supabase
      .from('providers')
      .select('price_from, price_to, price_unit, city')
      .eq('is_active', true)
      .eq('category_id', parseInt(categoryId))
      .eq('price_unit', unit)
      .not('price_from', 'is', null)
      .neq('user_id', user.id); // exclude own profile

    let globalQuery = supabase
      .from('providers')
      .select('price_from, price_to, price_unit')
      .eq('is_active', true)
      .eq('category_id', parseInt(categoryId))
      .eq('price_unit', unit)
      .not('price_from', 'is', null)
      .neq('user_id', user.id);

    const [{ data: localProviders }, { data: globalProviders }] = await Promise.all([
      city ? localQuery.eq('city', city) : localQuery.limit(0),
      globalQuery,
    ]);

    const localPrices = (localProviders ?? [])
      .map((p: any) => p.price_from as number)
      .filter((p) => p > 0);

    const globalPrices = (globalProviders ?? [])
      .map((p: any) => p.price_from as number)
      .filter((p) => p > 0);

    // Choose local data if enough samples, otherwise fall back to global
    const usedPrices = localPrices.length >= MIN_SAMPLES ? localPrices : globalPrices;
    const scope: PriceSuggestion['scope'] = localPrices.length >= MIN_SAMPLES ? 'local' : 'global';

    if (usedPrices.length < MIN_SAMPLES) {
      return NextResponse.json({ suggestion: null, sample_size: usedPrices.length });
    }

    const stats = calcStats(usedPrices);
    const suggestion: PriceSuggestion = {
      ...stats,
      sample_size: usedPrices.length,
      scope,
    };

    // Optionally enhance with AI explanation (only if API key is set)
    if (OPENAI_API_KEY && usedPrices.length >= 5) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10_000);

        const aiRes = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages: [
              {
                role: 'user',
                content: `Market pricing data for a service provider (category ID ${categoryId}, ${city || 'various cities'}, price per ${unit}):
Prices: ${usedPrices.slice(0, 20).join(', ')} €
Average: ${stats.avg}€, Median: ${stats.median}€, Range: ${stats.min}–${stats.max}€

Give a 1-sentence insight about positioning: where should a new provider price to be competitive but not undervalued? Be specific with numbers. Answer in English only.`,
              },
            ],
            max_tokens: 80,
            temperature: 0.3,
          }),
          signal: controller.signal,
        });

        clearTimeout(timeout);

        if (aiRes.ok) {
          const aiData = await aiRes.json();
          const insight = aiData.choices?.[0]?.message?.content?.trim();
          if (insight) {
            return NextResponse.json({ suggestion, insight });
          }
        }
      } catch {
        // AI insight failed — return just the stats
      }
    }

    return NextResponse.json({ suggestion });
  } catch (err) {
    console.error('Price suggestion error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
