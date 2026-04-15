import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { stripe } from '@/lib/stripe';

// POST - Create Stripe Express Dashboard login link
export async function POST() {
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: provider } = await supabase
      .from('providers')
      .select('id, stripe_account_id, stripe_onboarding_complete')
      .eq('user_id', user.id)
      .single() as { data: { id: string; stripe_account_id: string | null; stripe_onboarding_complete: boolean } | null };

    if (!provider?.stripe_account_id) {
      return NextResponse.json({ error: 'No Stripe account connected' }, { status: 400 });
    }

    if (!provider.stripe_onboarding_complete) {
      return NextResponse.json({ error: 'Onboarding not complete' }, { status: 400 });
    }

    const loginLink = await stripe.accounts.createLoginLink(provider.stripe_account_id);

    return NextResponse.json({ url: loginLink.url });
  } catch (error) {
    console.error('Dashboard link error:', error);
    return NextResponse.json({ error: 'Failed to create dashboard link' }, { status: 500 });
  }
}
