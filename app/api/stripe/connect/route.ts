import { NextResponse, NextRequest } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { stripe } from '@/lib/stripe';

// POST - Create Stripe Connect account for provider
export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get provider
    const { data: provider } = await supabase
      .from('providers')
      .select('id, stripe_account_id, stripe_onboarding_complete')
      .eq('user_id', user.id)
      .single() as { data: { id: string; stripe_account_id: string | null; stripe_onboarding_complete: boolean } | null };

    if (!provider) {
      return NextResponse.json({ error: 'Provider not found' }, { status: 404 });
    }

    let accountId = provider.stripe_account_id;

    if (!accountId) {
      // Create Express account
      const account = await stripe.accounts.create({
        type: 'express',
        country: 'DE',
        email: user.email,
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        metadata: { provider_id: provider.id, user_id: user.id },
      });

      accountId = account.id;

      await (supabase.from('providers') as any)
        .update({ stripe_account_id: accountId })
        .eq('id', provider.id);
    }

    // Create onboarding link
    const accountLink = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: `${process.env.NEXT_PUBLIC_SITE_URL}/dashboard/earnings?refresh=true`,
      return_url: `${process.env.NEXT_PUBLIC_SITE_URL}/dashboard/earnings?success=true`,
      type: 'account_onboarding',
    });

    return NextResponse.json({ url: accountLink.url });
  } catch (error) {
    console.error('Connect error:', error);
    return NextResponse.json({ error: 'Failed to create connect account' }, { status: 500 });
  }
}

// GET - Check Connect account status
export async function GET() {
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
      return NextResponse.json({ connected: false, onboarding_complete: false });
    }

    const account = await stripe.accounts.retrieve(provider.stripe_account_id);
    const isComplete = account.charges_enabled && account.payouts_enabled;

    // Update if status changed
    if (isComplete !== provider.stripe_onboarding_complete) {
      await (supabase.from('providers') as any)
        .update({ stripe_onboarding_complete: isComplete })
        .eq('id', provider.id);
    }

    // Fetch balance for connected accounts
    let available_balance = 0;
    let pending_balance = 0;
    if (isComplete) {
      try {
        const balance = await stripe.balance.retrieve({
          stripeAccount: provider.stripe_account_id,
        });
        available_balance = (balance.available || []).reduce(
          (sum, b) => sum + b.amount, 0
        ) / 100;
        pending_balance = (balance.pending || []).reduce(
          (sum, b) => sum + b.amount, 0
        ) / 100;
      } catch {
        // Balance fetch may fail for new accounts
      }
    }

    return NextResponse.json({
      connected: true,
      onboarding_complete: isComplete,
      charges_enabled: account.charges_enabled,
      payouts_enabled: account.payouts_enabled,
      available_balance,
      pending_balance,
    });
  } catch (error) {
    console.error('Connect status error:', error);
    return NextResponse.json({ error: 'Failed to check status' }, { status: 500 });
  }
}
