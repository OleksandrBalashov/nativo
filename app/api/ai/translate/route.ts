import { NextResponse, NextRequest } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';

// Language detection heuristic for fallback
function detectLanguage(text: string): string {
  const cyrillicCount = (text.match(/[а-яА-Я]/g) || []).length;
  const ukrainianChars = (text.match(/[іїєґІЇЄҐ]/g) || []).length;
  const latinCount = (text.match(/[a-zA-Z]/g) || []).length;
  const germanChars = (text.match(/[äöüÄÖÜß]/g) || []).length;

  if (cyrillicCount > latinCount) {
    return ukrainianChars > 0 ? 'uk' : 'ru';
  }
  if (germanChars > 0) return 'de';
  return 'en';
}

async function translateText(text: string, targetLang: string): Promise<{ translated: string; detectedLang: string }> {
  const url = new URL('https://translate.googleapis.com/translate_a/single');
  url.searchParams.set('client', 'gtx');
  url.searchParams.set('sl', 'auto');
  url.searchParams.set('tl', targetLang);
  url.searchParams.set('dt', 't');
  url.searchParams.set('q', text);

  const response = await fetch(url.toString());

  if (!response.ok) {
    throw new Error(`Translation API returned ${response.status}`);
  }

  const data = await response.json();

  const translated = data[0]
    .map((item: any[]) => item[0])
    .filter(Boolean)
    .join('');

  const detectedLang = data[2] || detectLanguage(text);

  return { translated, detectedLang };
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = rateLimit(req, RATE_LIMITS.ai, user.id);
    if (rl) return rl;

    const { text, target_language, message_id } = await req.json();

    if (!text || !target_language) {
      return NextResponse.json({ error: 'Text and target language required' }, { status: 400 });
    }

    const sourceLanguage = detectLanguage(text);

    // If source and target are the same, return original
    if (sourceLanguage === target_language) {
      return NextResponse.json({ translated: text, source_language: sourceLanguage });
    }

    // Translate using Google Translate API
    const { translated, detectedLang } = await translateText(text, target_language);

    // Store translation in message if message_id provided
    if (message_id) {
      const { data: message } = await supabase
        .from('messages')
        .select('translations')
        .eq('id', message_id)
        .single() as { data: { translations: Record<string, string> | null } | null };

      if (message) {
        const translations = message.translations || {};
        translations[target_language] = translated;
        await (supabase
          .from('messages')
          .update({
            original_language: detectedLang,
            translations,
          } as never)
          .eq('id', message_id));
      }
    }

    return NextResponse.json({
      translated,
      source_language: detectedLang,
      target_language,
    });
  } catch (error) {
    console.error('Translation error:', error);
    return NextResponse.json({ error: 'Translation failed' }, { status: 500 });
  }
}
