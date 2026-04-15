import { notFound } from 'next/navigation';
import { Metadata } from 'next';
import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/server';
import { Rating } from '@/components/ui/rating';
import { Avatar } from '@/components/ui/avatar';
import { T } from '@/components/T';
import { sanitizeHtml } from '@/lib/sanitize-html';

interface SEOPageProps {
  params: { slug: string };
}

const LANG_TO_HREFLANG: Record<string, string> = {
  uk: 'uk', ru: 'ru', de: 'de', en: 'en',
  pl: 'pl', tr: 'tr', ro: 'ro', ar: 'ar',
};

const SUPPORTED_LANGS = ['uk', 'ru', 'de', 'en', 'pl', 'tr', 'ro', 'ar'] as const;

function getBaseSlug(slug: string): string | null {
  for (const lang of SUPPORTED_LANGS) {
    if (slug.endsWith(`-${lang}`)) {
      return slug.slice(0, -(lang.length + 1));
    }
  }
  return null;
}

export async function generateMetadata({ params }: SEOPageProps): Promise<Metadata> {
  const supabase = createAdminClient();
  const { data: page } = await supabase
    .from('seo_landing_pages')
    .select('title, meta_description, language')
    .eq('slug', params.slug)
    .eq('is_published', true)
    .single();

  if (!page) return { title: 'Page Not Found' };

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://nativo.eu';
  const baseSlug = getBaseSlug(params.slug);

  const hreflangAlternates: Record<string, string> = {};
  if (baseSlug) {
    for (const lang of SUPPORTED_LANGS) {
      if (LANG_TO_HREFLANG[lang]) {
        hreflangAlternates[LANG_TO_HREFLANG[lang]] = `${siteUrl}/s/${baseSlug}-${lang}`;
      }
    }
    hreflangAlternates['x-default'] = `${siteUrl}/s/${baseSlug}-uk`;
  }

  return {
    title: page.title,
    description: page.meta_description,
    alternates: {
      canonical: `${siteUrl}/s/${params.slug}`,
      languages: Object.keys(hreflangAlternates).length > 0 ? hreflangAlternates : undefined,
    },
    openGraph: {
      title: page.title,
      description: page.meta_description || undefined,
      type: 'website',
      url: `${siteUrl}/s/${params.slug}`,
    },
  };
}

export default async function SEOLandingPage({ params }: SEOPageProps) {
  const supabase = createAdminClient();

  const { data: page } = await supabase
    .from('seo_landing_pages')
    .select('*')
    .eq('slug', params.slug)
    .eq('is_published', true)
    .single();

  if (!page) notFound();

  let query = supabase
    .from('providers')
    .select('id, title, city, rating, reviews_count, price_from, price_to, users!providers_user_id_fkey(full_name, avatar_url), categories(name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro)')
    .order('rating', { ascending: false })
    .limit(12);

  if (page.city) query = query.eq('city', page.city);
  if (page.category_id) query = query.eq('category_id', page.category_id);
  if (page.country) query = query.eq('country', page.country);

  const { data: providers } = await query;

  const { data: relatedPages } = await supabase
    .from('seo_landing_pages')
    .select('slug, h1')
    .eq('is_published', true)
    .eq('language', page.language || 'uk')
    .neq('slug', params.slug)
    .eq('country', page.country)
    .limit(6);

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://nativo.eu';

  const ratedProviders = (providers || []).filter((p: any) => p.rating > 0 && p.reviews_count > 0);
  const totalReviews = ratedProviders.reduce((sum: number, p: any) => sum + (p.reviews_count || 0), 0);
  const avgRating =
    ratedProviders.length > 0
      ? ratedProviders.reduce((sum: number, p: any) => sum + p.rating * (p.reviews_count || 1), 0) /
        ratedProviders.reduce((sum: number, p: any) => sum + (p.reviews_count || 1), 0)
      : null;

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: page.h1,
    description: page.meta_description || page.title,
    url: `${siteUrl}/s/${params.slug}`,
    provider: { '@type': 'Organization', name: 'Nativo', url: siteUrl },
    areaServed: { '@type': 'City', name: page.city || page.country },
    ...(providers && providers.length > 0 ? {
      offers: { '@type': 'AggregateOffer', offerCount: page.providers_count, priceCurrency: 'EUR' },
    } : {}),
    ...(avgRating !== null && totalReviews > 0 ? {
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: Math.round(avgRating * 10) / 10,
        reviewCount: totalReviews,
        bestRating: 5,
        worstRating: 1,
      },
    } : {}),
  };

  const hasProviders = providers && providers.length > 0;

  return (
    <div className="min-h-screen ">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* ── Hero ── */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-10">
          {/* Breadcrumb */}
          <nav className="inline-flex items-center gap-1.5 text-sm text-gray-400 mb-5 leading-none">
            <Link href="/" className="inline-flex items-center hover:text-[#5b7eff] transition-colors"><T k="nav.home" /></Link>
            <span aria-hidden>/</span>
            <Link href="/providers" className="inline-flex items-center hover:text-[#5b7eff] transition-colors"><T k="nav.providers" /></Link>
            <span aria-hidden>/</span>
            <span className="text-gray-600 truncate max-w-[200px]">{page.h1}</span>
          </nav>

          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold text-[#111827] tracking-tight">{page.h1}</h1>
              <p className="text-gray-500 mt-2">
                {providers?.length ?? 0} <T k="seo.providersFound" />
              </p>
            </div>

            {/* CTA card */}
            <div className="flex-shrink-0 bg-gradient-to-br from-[#6c8aff] to-[#4f6ef5] rounded-2xl px-6 py-5 text-white shadow-lg w-full lg:w-72">
              <p className="text-white/75 text-xs font-medium uppercase tracking-wide mb-2"><T k="seo.ctaTagline" /></p>
              <p className="font-bold text-base mb-5 leading-snug">{page.h1}</p>
              <Link
                href="/providers"
                className="block w-full text-center bg-white text-[#5b7eff] font-semibold text-sm px-4 py-2.5 rounded-xl hover:bg-blue-50 transition-colors mb-2"
              >
                <T k="seo.ctaFind" /> →
              </Link>
              <Link
                href="/register"
                className="block w-full text-center bg-white/10 text-white font-medium text-sm px-4 py-2.5 rounded-xl hover:bg-white/20 transition-colors border border-white/20"
              >
                <T k="seo.ctaRegister" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">

        {/* ── Provider cards ── */}
        {hasProviders ? (
          <section className="mb-12">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {providers!.map((provider: any) => (
                <Link key={provider.id} href={`/providers/${provider.id}`}>
                  <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-5 hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 h-full">
                    <div className="flex items-center gap-3 mb-3">
                      <Avatar
                        src={provider.users?.avatar_url}
                        name={provider.users?.full_name || 'Provider'}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#111827] truncate">{provider.users?.full_name}</p>
                        <div className="flex items-center gap-1">
                          <Rating value={provider.rating} size="sm" readonly />
                          <span className="text-xs text-gray-400">({provider.reviews_count})</span>
                        </div>
                      </div>
                    </div>
                    <p className="text-sm text-gray-600 line-clamp-2 mb-3">{provider.title}</p>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-400">{provider.city}</span>
                      {provider.price_from && (
                        <span className="text-sm font-semibold text-[#6c8aff]">
                          {provider.price_from}€{provider.price_to ? `–${provider.price_to}€` : '+'}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
            <div className="mt-6 text-center">
              <Link
                href="/providers"
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#6c8aff] text-white font-medium rounded-xl hover:bg-[#5b7eff] transition-colors"
              >
                <T k="seo.viewAll" /> →
              </Link>
            </div>
          </section>
        ) : (
          /* No providers — prominent CTA */
          <section className="mb-12">
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-8 text-center">
              <div className="w-14 h-14 bg-[#6c8aff]/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <svg className="w-7 h-7 text-[#6c8aff]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <h2 className="text-xl font-semibold text-[#111827] mb-2"><T k="seo.noProviders" /></h2>
              <p className="text-gray-500 mb-6 max-w-sm mx-auto"><T k="seo.noProvidersHint" /></p>
              <Link
                href="/providers"
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#6c8aff] text-white font-medium rounded-xl hover:bg-[#5b7eff] transition-colors"
              >
                <T k="seo.viewAll" /> →
              </Link>
            </div>
          </section>
        )}

        {/* ── AI SEO Content ── */}
        {page.content && (
          <section className="mb-12">
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl px-8 py-7
              [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-[#111827] [&_h2]:mt-6 [&_h2]:mb-3 [&_h2]:first:mt-0
              [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-[#111827] [&_h3]:mt-4 [&_h3]:mb-2
              [&_p]:text-gray-600 [&_p]:leading-relaxed [&_p]:mb-4 [&_p]:last:mb-0
              [&_ul]:my-3 [&_ul]:space-y-1.5 [&_ol]:my-3 [&_ol]:space-y-1.5
              [&_li]:text-gray-600 [&_li]:leading-relaxed [&_li]:pl-1
              [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5
              [&_strong]:text-[#111827] [&_strong]:font-semibold
              [&_a]:text-[#6c8aff] [&_a]:underline [&_a]:underline-offset-2
            "
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(page.content) }}
            />
          </section>
        )}

        {/* ── Related pages ── */}
        {relatedPages && relatedPages.length > 0 && (
          <section>
            <h2 className="text-base font-semibold text-[#111827] mb-3">
              <T k="seo.relatedServices" />
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {relatedPages.map((rp: any) => (
                <Link
                  key={rp.slug}
                  href={`/s/${rp.slug}`}
                  className="text-sm text-[#6c8aff] hover:text-[#5b7eff] hover:underline transition-colors truncate"
                >
                  {rp.h1}
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
