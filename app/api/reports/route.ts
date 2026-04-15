import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';

// POST - Create a report for a review
export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient();
    const adminClient = createAdminClient();

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Apply rate limiting
    const rateLimitResponse = rateLimit(request, RATE_LIMITS.createContent, user.id);
    if (rateLimitResponse) return rateLimitResponse;

    const body = await request.json();
    const { review_id, reason, description } = body;

    if (!review_id || !reason) {
      return NextResponse.json(
        { error: 'review_id and reason are required' },
        { status: 400 }
      );
    }

    // Validate reason
    const validReasons = [
      'spam',
      'inappropriate',
      'fake',
      'harassment',
      'personal_info',
      'other',
    ];
    if (!validReasons.includes(reason)) {
      return NextResponse.json(
        { error: 'Invalid reason' },
        { status: 400 }
      );
    }

    // Check if review exists
    const { data: review } = await adminClient
      .from('reviews')
      .select('id, user_id, provider_id')
      .eq('id', review_id)
      .single();

    if (!review) {
      return NextResponse.json({ error: 'Review not found' }, { status: 404 });
    }

    // Can't report own review
    if (review.user_id === user.id) {
      return NextResponse.json(
        { error: 'You cannot report your own review' },
        { status: 400 }
      );
    }

    // Check if already reported by this user
    const { data: existingReport } = await adminClient
      .from('reports')
      .select('id')
      .eq('reporter_id', user.id)
      .eq('review_id', review_id)
      .single();

    if (existingReport) {
      return NextResponse.json(
        { error: 'You have already reported this review' },
        { status: 409 }
      );
    }

    // Create report
    const { data: newReport, error } = await adminClient
      .from('reports')
      .insert({
        reporter_id: user.id,
        review_id,
        reason,
        description: description || null,
        status: 'pending',
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json(
      { message: 'Report submitted successfully', report: newReport },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating report:', error);
    return NextResponse.json(
      { error: 'Failed to create report' },
      { status: 500 }
    );
  }
}

// GET - Get user's reports
export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerClient();

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: reports, error } = await supabase
      .from('reports')
      .select(`
        *,
        review:reviews(id, rating, comment)
      `)
      .eq('reporter_id', user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return NextResponse.json({ reports });
  } catch (error) {
    console.error('Error fetching reports:', error);
    return NextResponse.json(
      { error: 'Failed to fetch reports' },
      { status: 500 }
    );
  }
}
