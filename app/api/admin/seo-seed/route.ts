/**
 * Admin API: Programmatically generate SEO landing page entries.
 *
 * POST /api/admin/seo-seed
 *
 * Generates one DB row per (category × city × language) combination
 * that doesn't already exist. Safe to call multiple times (idempotent).
 *
 * Body (optional):
 *   { countries?: string[], languages?: string[], limit?: number }
 */

import { NextRequest, NextResponse } from 'next/server'
import { checkIsAdmin, createAdminClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'
export const maxDuration = 60

const SUPPORTED_LANGUAGES = ['uk', 'ru', 'de', 'en'] as const

type Lang = typeof SUPPORTED_LANGUAGES[number]

const CITIES_BY_COUNTRY: Record<string, string[]> = {
  DE: [
    'Berlin', 'Hamburg', 'Munich', 'Cologne', 'Frankfurt',
    'Stuttgart', 'Düsseldorf', 'Dortmund', 'Essen', 'Leipzig',
    'Bremen', 'Dresden', 'Hannover', 'Nuremberg', 'Duisburg',
  ],
  PL: ['Warsaw', 'Krakow', 'Wroclaw', 'Poznan', 'Gdansk'],
  CZ: ['Prague', 'Brno', 'Ostrava'],
  AT: ['Vienna', 'Graz', 'Linz', 'Salzburg', 'Innsbruck'],
  NL: ['Amsterdam', 'Rotterdam', 'The Hague', 'Utrecht', 'Eindhoven'],
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/ü/g, 'ue')
    .replace(/ö/g, 'oe')
    .replace(/ä/g, 'ae')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function buildH1(
  categoryName: string,
  city: string,
  lang: Lang,
  country: string,
): string {
  const templates: Record<Lang, (cat: string, c: string, co: string) => string> = {
    uk: (cat, c) => `${cat} у ${c}`,
    ru: (cat, c) => `${cat} в ${c}`,
    de: (cat, c) => `${cat} in ${c}`,
    en: (cat, c, co) => `${cat} in ${c}, ${co}`,
  }
  return templates[lang](categoryName, city, country)
}

function buildTitle(categoryName: string, city: string, lang: Lang): string {
  const templates: Record<Lang, (cat: string, c: string) => string> = {
    uk: (cat, c) => `${cat} у ${c} — Nativo`,
    ru: (cat, c) => `${cat} в ${c} — Nativo`,
    de: (cat, c) => `${cat} in ${c} — Nativo`,
    en: (cat, c) => `${cat} in ${c} — Nativo`,
  }
  return templates[lang](categoryName, city)
}

function buildMetaDescription(categoryName: string, city: string, lang: Lang): string {
  const templates: Record<Lang, (cat: string, c: string) => string> = {
    uk: (cat, c) =>
      `Знайдіть перевірених майстрів «${cat}» у ${c}. Відгуки, рейтинги, безпечне бронювання на Nativo.`,
    ru: (cat, c) =>
      `Найдите проверенных мастеров «${cat}» в ${c}. Отзывы, рейтинги, безопасное бронирование на Nativo.`,
    de: (cat, c) =>
      `Finden Sie geprüfte ${cat}-Fachleute in ${c}. Bewertungen, Ratings, sichere Buchung auf Nativo.`,
    en: (cat, c) =>
      `Find verified ${cat} specialists in ${c}. Reviews, ratings, and secure booking on Nativo.`,
  }
  return templates[lang](categoryName, city)
}

export async function POST(req: NextRequest) {
  try {
    const { isAdmin } = await checkIsAdmin()
    if (!isAdmin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await req.json().catch(() => ({}))
    const {
      countries = Object.keys(CITIES_BY_COUNTRY),
      languages = [...SUPPORTED_LANGUAGES],
      limit = 500,
    } = body

    const supabase = createAdminClient()

    // Fetch active subcategories (parent_id !== null = subcategory)
    const { data: categories, error: catError } = await supabase
      .from('categories')
      .select('id, slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro')
      .eq('is_active', true)
      .not('parent_id', 'is', null)

    if (catError) {
      return NextResponse.json({ error: catError.message }, { status: 500 })
    }

    if (!categories || categories.length === 0) {
      return NextResponse.json({ message: 'No categories found', inserted: 0 })
    }

    // Fetch existing slugs to avoid duplicates
    const { data: existingSlugs } = await supabase
      .from('seo_landing_pages')
      .select('slug')

    const existingSet = new Set((existingSlugs || []).map((r: { slug: string }) => r.slug))

    const rows: Record<string, unknown>[] = []

    outer: for (const country of countries) {
      const cities = CITIES_BY_COUNTRY[country as keyof typeof CITIES_BY_COUNTRY] || []
      for (const city of cities) {
        for (const cat of categories) {
          for (const lang of languages as Lang[]) {
            const slug = `${cat.slug}-${slugify(city)}-${lang}`

            if (existingSet.has(slug)) continue

            const catName: string =
              (cat as Record<string, string>)[`name_${lang}`] ||
              cat.name_en ||
              cat.name_uk

            rows.push({
              slug,
              country,
              city,
              category_id: cat.id,
              language: lang,
              title: buildTitle(catName, city, lang),
              h1: buildH1(catName, city, lang, country),
              meta_description: buildMetaDescription(catName, city, lang),
              is_published: true,
              providers_count: 0,
            })

            if (rows.length >= limit) break outer
          }
        }
      }
    }

    if (rows.length === 0) {
      return NextResponse.json({ message: 'All pages already exist', inserted: 0 })
    }

    // Batch upsert in chunks of 100
    let inserted = 0
    const CHUNK = 100
    for (let i = 0; i < rows.length; i += CHUNK) {
      const chunk = rows.slice(i, i + CHUNK)
      const { error } = await supabase
        .from('seo_landing_pages')
        .upsert(chunk as any, { onConflict: 'slug', ignoreDuplicates: true })
      if (!error) inserted += chunk.length
    }

    return NextResponse.json({ inserted, total: rows.length })
  } catch (err) {
    console.error('SEO seed error:', err)
    return NextResponse.json({ error: 'Failed to seed SEO pages' }, { status: 500 })
  }
}
