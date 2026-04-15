import { NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'

// GET - Get user's loyalty points data
export async function GET() {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const admin = createAdminClient()

    // Get or create loyalty record
    let loyalty: any = null
    try {
      const { data } = await (admin.from('loyalty_points') as any)
        .select('*')
        .eq('user_id', user.id)
        .single()
      loyalty = data
    } catch {}

    if (!loyalty) {
      try {
        const { data } = await (admin.from('loyalty_points') as any)
          .insert({ user_id: user.id, points: 200, lifetime_points: 200 }) // welcome bonus
          .select()
          .single()
        loyalty = data

        // Record welcome bonus transaction
        await (admin.from('loyalty_transactions') as any).insert({
          user_id: user.id,
          points: 200,
          type: 'welcome_earn',
          description: 'Welcome bonus',
        })
      } catch {
        loyalty = { points: 0, lifetime_points: 0, tier: 'bronze', tier_discount_pct: 0 }
      }
    }

    // Get transaction history
    let transactions: any[] = []
    try {
      const { data } = await (admin.from('loyalty_transactions') as any)
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20)
      transactions = data || []
    } catch {}

    // Calculate points to next tier
    const tierThresholds: Record<string, number> = {
      bronze: 0,
      silver: 500,
      gold: 2000,
      platinum: 5000,
    }
    const tiers = ['bronze', 'silver', 'gold', 'platinum']
    const currentTierIdx = tiers.indexOf(loyalty.tier)
    const nextTier = currentTierIdx < tiers.length - 1 ? tiers[currentTierIdx + 1] : null
    const pointsToNext = nextTier ? tierThresholds[nextTier] - loyalty.lifetime_points : 0

    return NextResponse.json({
      loyalty,
      transactions,
      tierInfo: {
        current: loyalty.tier,
        discount: loyalty.tier_discount_pct,
        nextTier,
        pointsToNext: Math.max(0, pointsToNext),
        nextThreshold: nextTier ? tierThresholds[nextTier] : null,
      },
    })
  } catch (error) {
    console.error('Loyalty API error:', error)
    return NextResponse.json({ error: 'Failed to fetch loyalty data' }, { status: 500 })
  }
}
