import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { PLAN_FEATURES } from '@/lib/stripe';

// GET - Get current user's subscription
export async function GET() {
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: subscription } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', user.id)
      .single() as { data: any };

    const plan = subscription?.plan || 'free';
    const features = PLAN_FEATURES[plan as keyof typeof PLAN_FEATURES];

    // Get current month response usage
    const { data: provider } = await supabase
      .from('providers')
      .select('id')
      .eq('user_id', user.id)
      .single() as { data: { id: number } | null };

    let responsesUsed = 0;
    let responsesLimit: number = PLAN_FEATURES.free.responses_per_month;

    if (provider) {
      const month = new Date().toISOString().slice(0, 7);
      const { data: limits } = await supabase
        .from('response_limits')
        .select('responses_used, responses_limit')
        .eq('provider_id', provider.id)
        .eq('month', month)
        .single() as { data: { responses_used: number; responses_limit: number } | null };

      if (limits) {
        responsesUsed = limits.responses_used;
        responsesLimit = limits.responses_limit;
      }
    }

    return NextResponse.json({
      subscription: subscription || { plan: 'free', status: 'active' },
      features,
      usage: {
        responses_used: responsesUsed,
        responses_limit: responsesLimit,
      },
    });
  } catch (error) {
    console.error('Subscription fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch subscription' }, { status: 500 });
  }
}
