import { MetadataRoute } from 'next';
import { createAdminClient } from '@/lib/supabase/server';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://nativo.eu';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const adminClient = createAdminClient();

  // Static pages
  const staticPages = [
    '',
    '/providers',
    '/requests',
    '/categories',
    '/become-provider',
    '/pricing',
    '/help',
    '/help/providers',
    '/login',
    '/register',
    '/privacy',
    '/terms',
    '/impressum',
    '/datenschutz',
  ].map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === '' ? 'daily' as const : 'weekly' as const,
    priority: route === '' ? 1 : route.includes('providers') || route.includes('requests') ? 0.9 : 0.7,
  }));

  // Dynamic provider pages
  const { data: providers } = await adminClient
    .from('providers')
    .select('id, updated_at')
    .eq('is_active', true)
    .order('updated_at', { ascending: false })
    .limit(1000);

  const providerPages = (providers || []).map((provider: { id: string; updated_at: string }) => ({
    url: `${siteUrl}/providers/${provider.id}`,
    lastModified: new Date(provider.updated_at),
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }));

  // Dynamic request pages (only open)
  const { data: requests } = await adminClient
    .from('requests')
    .select('id, updated_at')
    .eq('status', 'open')
    .order('updated_at', { ascending: false })
    .limit(500);

  const requestPages = (requests || []).map((request: { id: string; updated_at: string }) => ({
    url: `${siteUrl}/requests/${request.id}`,
    lastModified: new Date(request.updated_at),
    changeFrequency: 'daily' as const,
    priority: 0.7,
  }));

  // Category pages
  const { data: categories } = await adminClient
    .from('categories')
    .select('slug')
    .eq('is_active', true);

  const categoryPages = (categories || []).map((category: { slug: string }) => ({
    url: `${siteUrl}/categories/${category.slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }));

  // SEO landing pages
  const { data: seoPages } = await adminClient
    .from('seo_landing_pages')
    .select('slug, updated_at')
    .eq('is_published', true)
    .limit(5000);

  const seoLandingPages = (seoPages || []).map((page: { slug: string; updated_at: string }) => ({
    url: `${siteUrl}/s/${page.slug}`,
    lastModified: new Date(page.updated_at),
    changeFrequency: 'weekly' as const,
    priority: 0.6,
  }));

  return [...staticPages, ...providerPages, ...requestPages, ...categoryPages, ...seoLandingPages];
}
