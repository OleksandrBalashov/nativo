import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';

const MIN_REVIEWS = 3;
const MAX_REVIEWS = 20;

/**
 * GET /api/providers/[id]/review-summary
 *
 * Generates an AI summary of the provider's reviews using gpt-4o-mini.
 * Returns a 2-3 sentence summary highlighting strengths and any concerns.
 *
 * Query params:
 *   lang - output language code (en, uk, ru, de). Defaults to 'en'.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
  const { id } = params;
  const lang = request.nextUrl.searchParams.get('lang') || 'en';

  try {
    const supabase = await createServerClient();

    // Fetch latest reviews
    const { data: reviews, error } = await (supabase as any)
      .from('reviews')
      .select('rating, comment, created_at')
      .eq('provider_id', id)
      .not('comment', 'is', null)
      .order('created_at', { ascending: false })
      .limit(MAX_REVIEWS) as { data: Array<{ rating: number; comment: string; created_at: string }> | null; error: any };

    if (error) {
      return NextResponse.json({ error: 'Failed to fetch reviews' }, { status: 500 });
    }

    const meaningful = reviews?.filter((r) => r.comment && r.comment.trim().length > 10) ?? [];

    if (meaningful.length < MIN_REVIEWS) {
      return NextResponse.json({ summary: null, count: meaningful.length });
    }

    if (!OPENAI_API_KEY) {
      // Fallback: return a generic summary without AI
      const avgRating = meaningful.reduce((s, r) => s + r.rating, 0) / meaningful.length;
      return NextResponse.json({
        summary: `Provider has ${meaningful.length} reviews with an average rating of ${avgRating.toFixed(1)}.`,
        count: meaningful.length,
        ai: false,
      });
    }

    const langMap: Record<string, string> = {
      uk: 'Ukrainian',
      ru: 'Russian',
      de: 'German',
      en: 'English',
    };
    const outputLang = langMap[lang] || 'English';

    const reviewTexts = meaningful
      .map((r) => `[${r.rating}★] ${r.comment}`)
      .join('\n');

    const prompt = `You are summarizing customer reviews for a service provider on a marketplace.

Reviews (${meaningful.length} total):
${reviewTexts}

Write a concise 2-3 sentence summary in ${outputLang} that:
1. Highlights the main strengths clients mention
2. Notes any recurring concerns (if any)
3. Gives an overall impression

Be objective and specific. Do NOT start with "The provider" or "This provider". Write as if describing the service to a potential client.`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    let summary: string;
    try {
      const aiRes = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [{ role: 'user', content: prompt }],
          max_tokens: 200,
          temperature: 0.5,
        }),
        signal: controller.signal,
      });

      if (!aiRes.ok) {
        throw new Error(`OpenAI error: ${aiRes.status}`);
      }

      const aiData = await aiRes.json();
      summary = aiData.choices?.[0]?.message?.content?.trim() ?? '';
    } finally {
      clearTimeout(timeout);
    }

    if (!summary) {
      return NextResponse.json({ summary: null, count: meaningful.length });
    }

    return NextResponse.json({ summary, count: meaningful.length, ai: true });
  } catch (err) {
    console.error('Review summary error:', err);
    return NextResponse.json({ error: 'Failed to generate summary' }, { status: 500 });
  }
}
