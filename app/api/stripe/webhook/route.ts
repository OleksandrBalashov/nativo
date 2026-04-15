import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { createAdminClient } from '@/lib/supabase/server';
import Stripe from 'stripe';

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!;

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get('stripe-signature')!;

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err) {
    console.error('Webhook signature verification failed:', err);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  const supabase = createAdminClient();

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.mode === 'subscription' && session.metadata?.user_id) {
          const subscription = await stripe.subscriptions.retrieve(session.subscription as string);
          await handleSubscriptionUpdate(supabase, subscription, session.metadata.user_id);
        }
        break;
      }

      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        const userId = subscription.metadata?.user_id;
        if (userId) {
          await handleSubscriptionUpdate(supabase, subscription, userId);
        }
        break;
      }

      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as Stripe.Invoice;
        const invoiceAny = invoice as any;
        if (invoiceAny.subscription && invoice.customer) {
          // Record payment
          const customerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer.id;
          const { data: sub } = await supabase
            .from('subscriptions')
            .select('user_id')
            .eq('stripe_customer_id', customerId)
            .single() as { data: { user_id: string } | null };

          if (sub) {
            try {
              await (supabase.from('payments') as any).insert({
                user_id: sub.user_id,
                type: 'subscription',
                amount: (invoice.amount_paid || 0) / 100,
                currency: invoice.currency.toUpperCase(),
                status: 'succeeded',
                stripe_invoice_id: invoice.id,
                description: `Subscription payment`,
              });
            } catch {
              console.warn('payments table may not exist yet');
            }
          }
        }
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id;
        if (customerId) {
          const { data: sub } = await supabase
            .from('subscriptions')
            .select('user_id')
            .eq('stripe_customer_id', customerId)
            .single() as { data: { user_id: string } | null };

          if (sub) {
            try {
              await (supabase.from('payments') as any).insert({
                user_id: sub.user_id,
                type: 'subscription',
                amount: (invoice.amount_due || 0) / 100,
                currency: invoice.currency.toUpperCase(),
                status: 'failed',
                stripe_invoice_id: invoice.id,
                description: `Failed subscription payment`,
              });
            } catch {
              console.warn('payments table may not exist yet');
            }

            // Notify user
            try {
              await (supabase.from('notifications') as any).insert({
                user_id: sub.user_id,
                type: 'payment_failed',
                title: 'Payment Failed',
                message: 'Your subscription payment failed. Please update your payment method.',
                link: '/dashboard/subscription',
              });
            } catch {
              console.warn('notifications insert failed');
            }
          }
        }
        break;
      }

      case 'account.updated': {
        const account = event.data.object as Stripe.Account;
        if (account.charges_enabled && account.payouts_enabled) {
          // Update provider onboarding status
          await (supabase.from('providers') as any)
            .update({ stripe_onboarding_complete: true })
            .eq('stripe_account_id', account.id);
        }
        break;
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Webhook handler error:', error);
    return NextResponse.json({ error: 'Webhook handler failed' }, { status: 500 });
  }
}

async function handleSubscriptionUpdate(
  supabase: ReturnType<typeof createAdminClient>,
  subscription: Stripe.Subscription,
  userId: string
) {
  const plan = subscription.metadata?.plan as 'pro' | 'business' || 'pro';
  const status = subscription.status === 'active' ? 'active'
    : subscription.status === 'canceled' ? 'canceled'
    : subscription.status === 'past_due' ? 'past_due'
    : subscription.status === 'trialing' ? 'trialing'
    : 'incomplete';

  const isActive = status === 'active' || status === 'trialing';

  // Update subscription record
  // Note: current_period_start/end accessed via `as any` since newer Stripe types removed these fields
  const subAny = subscription as any;
  await (supabase.from('subscriptions') as any).upsert({
    user_id: userId,
    plan: isActive ? plan : 'free',
    status,
    stripe_subscription_id: subscription.id,
    stripe_price_id: subscription.items.data[0]?.price?.id || null,
    current_period_start: subAny.current_period_start ? new Date(subAny.current_period_start * 1000).toISOString() : null,
    current_period_end: subAny.current_period_end ? new Date(subAny.current_period_end * 1000).toISOString() : null,
    cancel_at_period_end: subscription.cancel_at_period_end,
    trial_end: subscription.trial_end ? new Date(subscription.trial_end * 1000).toISOString() : null,
  }, { onConflict: 'user_id' });

  // Update provider's plan
  const { data: provider } = await supabase
    .from('providers')
    .select('id')
    .eq('user_id', userId)
    .single() as { data: { id: string } | null };

  if (provider) {
    await (supabase.from('providers') as any)
      .update({ subscription_plan: isActive ? plan : 'free' })
      .eq('id', provider.id);

    // Update response limits for the current month (table may not exist yet)
    try {
      const month = new Date().toISOString().slice(0, 7);
      if (isActive) {
        await (supabase.from('response_limits') as any).upsert({
          provider_id: provider.id,
          month,
          responses_limit: -1, // unlimited for paid plans
        }, { onConflict: 'provider_id,month' });
      } else {
        // Downgrade/cancellation: reset to free tier limit (5 responses/month)
        await (supabase.from('response_limits') as any).upsert({
          provider_id: provider.id,
          month,
          responses_limit: 5,
        }, { onConflict: 'provider_id,month' });
      }
    } catch {
      console.warn('response_limits table may not exist yet');
    }
  }
}
