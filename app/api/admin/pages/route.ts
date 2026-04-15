import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';

// Helper: verify the requesting user is an admin
async function verifyAdmin(): Promise<{ userId: string } | NextResponse> {
  const supabase = await createServerClient();
  const adminClient = createAdminClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: profile } = await adminClient.from('users').select('is_admin').eq('id', user.id).single();
  if (!profile?.is_admin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  return { userId: user.id };
}

// GET - Fetch all pages (admin only)
export async function GET() {
  try {
    const authResult = await verifyAdmin();
    if (authResult instanceof NextResponse) return authResult;

    const adminClient = createAdminClient();

    const { data: pages, error } = await adminClient
      .from('pages')
      .select('*')
      .order('slug', { ascending: true });

    if (error) throw error;

    return NextResponse.json({ pages });
  } catch (error) {
    console.error('Error fetching pages:', error);
    return NextResponse.json(
      { error: 'Failed to fetch pages' },
      { status: 500 }
    );
  }
}

// PUT - Update a page (admin only)
export async function PUT(request: NextRequest) {
  try {
    const authResult = await verifyAdmin();
    if (authResult instanceof NextResponse) return authResult;

    const { userId } = authResult;
    const body = await request.json();
    const {
      id,
      title_uk,
      title_de,
      title_ru,
      title_en,
      content_uk,
      content_de,
      content_ru,
      content_en,
      is_published,
    } = body;

    if (!id) {
      return NextResponse.json(
        { error: 'Page id is required' },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();

    const { data: page, error } = await adminClient
      .from('pages')
      .update({
        title_uk,
        title_de,
        title_ru,
        title_en,
        content_uk,
        content_de,
        content_ru,
        content_en,
        is_published,
        updated_at: new Date().toISOString(),
        updated_by: userId,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ page });
  } catch (error) {
    console.error('Error updating page:', error);
    return NextResponse.json(
      { error: 'Failed to update page' },
      { status: 500 }
    );
  }
}
