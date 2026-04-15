import { NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'

// GET - Get provider's gamification data (level, streak, achievements, quests)
export async function GET() {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const admin = createAdminClient()

    // Get provider
    const { data: provider } = await supabase
      .from('providers')
      .select('id')
      .eq('user_id', user.id)
      .single() as { data: { id: string } | null }

    if (!provider) {
      return NextResponse.json({ error: 'Not a provider' }, { status: 404 })
    }

    // Get or create gamification record
    let gamification: any = null
    try {
      const { data } = await (admin.from('provider_gamification') as any)
        .select('*')
        .eq('provider_id', provider.id)
        .single()
      gamification = data
    } catch {}

    if (!gamification) {
      try {
        const { data } = await (admin.from('provider_gamification') as any)
          .insert({ provider_id: provider.id })
          .select()
          .single()
        gamification = data
      } catch {
        gamification = {
          level: 'newcomer', xp: 0,
          response_streak: 0, best_response_streak: 0,
          orders_completed: 0, orders_this_month: 0,
          five_star_reviews: 0, repeat_clients: 0,
          monthly_quest_target: 5, monthly_quest_progress: 0,
        }
      }
    }

    // Get earned achievements
    let earnedAchievements: any[] = []
    try {
      const { data } = await (admin.from('provider_achievements') as any)
        .select('achievement_id, earned_at, achievements(slug, icon, category, xp_reward)')
        .eq('provider_id', provider.id)
        .order('earned_at', { ascending: false })
      earnedAchievements = data || []
    } catch {}

    // Get all achievements
    let allAchievements: any[] = []
    try {
      const { data } = await (admin.from('achievements') as any)
        .select('*')
        .order('sort_order')
      allAchievements = data || []
    } catch {}

    // Calculate XP needed for next level
    const levelThresholds: Record<string, number> = {
      newcomer: 0,
      rising: 200,
      master: 600,
      expert: 1500,
      legend: 3500,
    }
    const levels = ['newcomer', 'rising', 'master', 'expert', 'legend']
    const currentIdx = levels.indexOf(gamification.level)
    const nextLevel = currentIdx < levels.length - 1 ? levels[currentIdx + 1] : null
    const xpForNext = nextLevel ? levelThresholds[nextLevel] - gamification.xp : 0

    return NextResponse.json({
      gamification,
      achievements: {
        earned: earnedAchievements,
        all: allAchievements,
      },
      levelInfo: {
        current: gamification.level,
        xp: gamification.xp,
        nextLevel,
        xpForNext: Math.max(0, xpForNext),
        nextThreshold: nextLevel ? levelThresholds[nextLevel] : null,
      },
    })
  } catch (error) {
    console.error('Gamification API error:', error)
    return NextResponse.json({ error: 'Failed to fetch gamification data' }, { status: 500 })
  }
}
