import { NextResponse, NextRequest } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import { detectCategoryFromText } from '@/lib/category-detect';

interface CategoryRow {
  id: number;
  slug: string;
  name_uk: string;
  name_ru: string;
  name_en: string | null;
  name_de: string;
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { text, request_id } = await req.json();

    if (!text || text.length < 3) {
      return NextResponse.json({ error: 'Text too short' }, { status: 400 });
    }

    // Use keyword-based detection
    const result = detectCategoryFromText(text);

    if (result) {
      // Look up category by slug
      const { data: category } = await supabase
        .from('categories')
        .select('id, slug, name_uk, name_ru, name_en, name_de, name_tr, name_pl, name_ar, name_ro')
        .eq('slug', result)
        .single() as { data: CategoryRow | null };

      if (category) {
        // Log suggestion using admin client (RLS allows only SELECT for regular users)
        const adminClient = createAdminClient();
        await adminClient.from('ai_category_suggestions').insert({
          request_id: request_id || null,
          input_text: text.substring(0, 500),
          suggested_category_id: category.id,
          confidence: 0.8,
        });

        return NextResponse.json({
          category_id: category.id,
          slug: category.slug,
          names: {
            uk: category.name_uk,
            ru: category.name_ru,
            en: category.name_en,
            de: category.name_de,
          },
          confidence: 0.8,
        });
      }
    }

    return NextResponse.json({ category_id: null, confidence: 0 });
  } catch (error) {
    console.error('Category detection error:', error);
    return NextResponse.json({ error: 'Detection failed' }, { status: 500 });
  }
}
