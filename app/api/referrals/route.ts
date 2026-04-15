import { NextResponse, NextRequest } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'

// GET - Get user's referral data (code, stats, history)
export async function GET() {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const admin = createAdminClient()

    // Get or create referral code
    let refCode: any = null
    try {
      const { data } = await (admin.from('referral_codes') as any)
        .select('*')
        .eq('user_id', user.id)
        .single()
      refCode = data
    } catch {}

    if (!refCode) {
      const code = 'NTV-' + Math.random().toString(36).substring(2, 8).toUpperCase()
      try {
        const { data: newCode } = await (admin.from('referral_codes') as any)
          .insert({ user_id: user.id, code })
          .select()
          .single()
        refCode = newCode
        // Also save to users table
        await admin.from('users').update({ referral_code: code } as any).eq('id', user.id)
      } catch {
        refCode = { code, user_id: user.id }
      }
    }

    // Get referral stats
    let referrals: any[] = []
    try {
      const { data } = await (admin.from('referrals') as any)
        .select('id, status, referrer_bonus, created_at')
        .eq('referrer_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20)
      referrals = data || []
    } catch {}

    const stats = {
      total: referrals.length,
      qualified: referrals.filter((r: any) => r.status === 'qualified' || r.status === 'rewarded').length,
      earned: referrals.filter((r: any) => r.status === 'rewarded').reduce((sum: number, r: any) => sum + (r.referrer_bonus || 0), 0),
    }

    // Get credits balance
    let credits = { balance: 0, total_earned: 0 }
    try {
      const { data } = await (admin.from('user_credits') as any)
        .select('balance, total_earned')
        .eq('user_id', user.id)
        .single()
      if (data) credits = data
    } catch {}

    return NextResponse.json({
      code: refCode?.code || null,
      stats,
      credits,
      referrals,
    })
  } catch (error) {
    console.error('Referral API error:', error)
    return NextResponse.json({ error: 'Failed to fetch referral data' }, { status: 500 })
  }
}

// POST - Apply a referral code (for new users)
export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { code } = await req.json()

    if (!code || typeof code !== 'string') {
      return NextResponse.json({ error: 'Code is required' }, { status: 400 })
    }

    const admin = createAdminClient()

    // Check if user already has a referral
    try {
      const { data: existingRef } = await (admin.from('referrals') as any)
        .select('id')
        .eq('referred_id', user.id)
        .single()

      if (existingRef) {
        return NextResponse.json({ error: 'You have already used a referral code' }, { status: 400 })
      }
    } catch {}

    // Find the referral code
    const { data: refCode } = await (admin.from('referral_codes') as any)
      .select('*')
      .eq('code', code.toUpperCase().trim())
      .eq('is_active', true)
      .single()

    if (!refCode) {
      return NextResponse.json({ error: 'Invalid or expired code' }, { status: 404 })
    }

    // Can't refer yourself
    if (refCode.user_id === user.id) {
      return NextResponse.json({ error: 'Cannot use your own code' }, { status: 400 })
    }

    // Check max uses
    if (refCode.max_uses && refCode.uses_count >= refCode.max_uses) {
      return NextResponse.json({ error: 'Code has reached maximum uses' }, { status: 400 })
    }

    const bonusAmount = refCode.bonus_amount || 15

    // Create referral record with immediate qualification
    await (admin.from('referrals') as any).insert({
      referrer_id: refCode.user_id,
      referred_id: user.id,
      referral_code_id: refCode.id,
      status: 'qualified',
      referrer_bonus: bonusAmount,
      referred_bonus: bonusAmount,
      referred_rewarded: true,
    })

    // Increment uses count
    await (admin.from('referral_codes') as any)
      .update({ uses_count: (refCode.uses_count || 0) + 1 })
      .eq('id', refCode.id)

    // Save referred_by on user
    await admin.from('users').update({ referred_by: refCode.user_id } as any).eq('id', user.id)

    // Award welcome bonus credits to the referred user
    try {
      const { data: existingCredits } = await (admin.from('user_credits') as any)
        .select('id, balance, total_earned')
        .eq('user_id', user.id)
        .single()

      if (existingCredits) {
        await (admin.from('user_credits') as any)
          .update({
            balance: (existingCredits.balance || 0) + bonusAmount,
            total_earned: (existingCredits.total_earned || 0) + bonusAmount,
          })
          .eq('user_id', user.id)
      } else {
        await (admin.from('user_credits') as any)
          .insert({
            user_id: user.id,
            balance: bonusAmount,
            total_earned: bonusAmount,
            total_spent: 0,
            currency: refCode.bonus_currency || 'EUR',
          })
      }

      // Record the credit transaction
      await (admin.from('credit_transactions') as any).insert({
        user_id: user.id,
        amount: bonusAmount,
        type: 'referral_bonus',
        description: `Welcome bonus from referral code ${refCode.code}`,
        reference_id: refCode.id.toString(),
      })
    } catch (creditError) {
      console.error('Error awarding referral credits:', creditError)
    }

    return NextResponse.json({
      success: true,
      message: 'Referral code applied!',
      bonus: bonusAmount,
    })
  } catch (error) {
    console.error('Apply referral error:', error)
    return NextResponse.json({ error: 'Failed to apply code' }, { status: 500 })
  }
}
