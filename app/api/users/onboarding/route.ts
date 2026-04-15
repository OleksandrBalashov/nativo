import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'

// POST - Complete client onboarding
export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const {
      country,
      city,
      preferred_service_language,
      native_languages,
      additional_languages,
      preferred_categories,
    } = body

    const { error } = await adminClient
      .from('users')
      .update({
        country: country || 'DE',
        city: city || null,
        preferred_service_language: preferred_service_language || (native_languages?.[0]) || null,
        native_languages: native_languages || [],
        additional_languages: additional_languages || [],
        preferred_categories: preferred_categories || [],
        onboarding_completed: true,
      })
      .eq('id', user.id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error saving onboarding:', error)
    return NextResponse.json(
      { error: 'Failed to save onboarding data' },
      { status: 500 }
    )
  }
}
