import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Metadata } from 'next';
import { ShieldCheck, Check, Star, Zap, MapPin, ChevronRight, Home } from 'lucide-react';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Rating } from '@/components/ui/rating';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ReviewsList } from '@/components/ReviewsList';
import { ShareButtons } from '@/components/ShareButtons';
import { BookingCalendarSection } from '@/components/BookingCalendarSection';
import { formatPriceRange, getCategoryName } from '@/lib/utils';
import { TranslatedCategoryName } from '@/components/TranslatedCategoryName';
import { isUserOnline, formatLastSeen } from '@/lib/activity';
import { ProviderViewTracker } from '@/components/ProviderViewTracker';
import { ContactProviderButton } from '@/components/ContactProviderButton';
import { AboutMeTranslation } from '@/components/AboutMeTranslation';
import { FormattedPrice } from '@/components/FormattedPrice';
import { ProviderFavoriteButton } from '@/components/ProviderFavoriteButton';
import { SimilarProviders } from '@/components/SimilarProviders';
import { GoogleReviews } from '@/components/GoogleReviews';
import { FriendRecommendations } from '@/components/FriendRecommendations';
import { QRCode } from '@/components/QRCode';
import { ServicePackages } from '@/components/ServicePackages';
import { T } from '@/components/T';
import { TrustScore } from '@/components/TrustScore';
import { DeleteProviderButton } from '@/components/DeleteProviderButton';
import { CategoryIcon, LocationIcon, CheckIcon, DocumentIcon, InvoiceIcon, TruckIcon } from '@/components/icons/CategoryIcons';
import {
  generateProviderSchema,
  generateBreadcrumbSchema,
  generateReviewSchema,
  JsonLd,
} from '@/lib/schema';

interface ProviderPageProps {
  params: { id: string };
}

// Generate dynamic metadata for provider page
export async function generateMetadata({ params }: ProviderPageProps): Promise<Metadata> {
  const adminClient = createAdminClient();

  const { data: provider } = await adminClient
    .from('providers')
    .select('id, title, city, rating, reviews_count, users!providers_user_id_fkey(full_name, avatar_url), categories(name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro)')
    .eq('id', params.id)
    .single();

  if (!provider) {
    return { title: 'Майстер не знайдений' };
  }

  const name = (provider as any).users?.full_name || 'Майстер';
  const category = getCategoryName((provider as any).categories, 'uk') || 'Послуги';
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://nativo.eu';

  return {
    title: `${name} - ${category} в ${provider.city}`,
    description: `${provider.title}. Рейтинг: ${(provider.rating || 0).toFixed(1)} (${provider.reviews_count || 0} відгуків). ${category} в ${provider.city}.`,
    openGraph: {
      title: `${name} - ${category} в ${provider.city}`,
      description: `${provider.title}. Рейтинг: ${(provider.rating || 0).toFixed(1)}`,
      url: `${siteUrl}/providers/${provider.id}`,
      type: 'profile',
      images: (provider as any).users?.avatar_url ? [(provider as any).users.avatar_url] : undefined,
    },
  };
}

export default async function ProviderPage({ params }: ProviderPageProps) {
  const supabase = await createServerClient();

  // Get current user to check if they own this provider
  const { data: { user } } = await supabase.auth.getUser();

  // Fetch provider
  const { data: providerData, error } = await supabase
    .from('providers')
    .select('*, users!providers_user_id_fkey(full_name, avatar_url, city, last_seen), categories(slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro)')
    .eq('id', params.id)
    .eq('is_active', true)
    .single();

  if (error || !providerData) {
    notFound();
  }

  const provider = providerData as any;
  const isOwnProvider = user?.id === provider.user_id;

  // Fetch reviews
  const { data: reviews } = await supabase
    .from('reviews')
    .select('*, users!reviews_user_id_fkey(full_name, avatar_url)')
    .eq('provider_id', params.id)
    .order('created_at', { ascending: false })
    .limit(10)

  // Fetch before/after portfolio pairs
  const { data: portfolioPairs } = await supabase
    .from('provider_portfolio_pairs')
    .select('*')
    .eq('provider_id', params.id)
    .order('sort_order')

  // Fetch service packages
  const { data: servicePackages } = await (supabase as any)
    .from('service_packages')
    .select('*')
    .eq('provider_id', params.id)
    .eq('is_active', true)
    .order('sort_order')

  // Fetch AI review summary (non-blocking — ignore errors)
  let reviewSummary: string | null = null;
  let reviewSummaryCount = 0;
  try {
    const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://nativo.eu';
    const summaryRes = await fetch(`${APP_URL}/api/providers/${params.id}/review-summary`, {
      next: { revalidate: 3600 }, // cache 1 hour
    });
    if (summaryRes.ok) {
      const summaryData = await summaryRes.json();
      reviewSummary = summaryData.summary ?? null;
      reviewSummaryCount = summaryData.count ?? 0;
    }
  } catch { /* non-critical */ }

  // Compute badges
  const badges: string[] = []
  if (provider.rating > 4.8 && provider.reviews_count > 10) badges.push('top_master')
  if (provider.response_time_hours != null && provider.response_time_hours < 1) badges.push('fast_responder')
  if (new Date(provider.created_at) < new Date(Date.now() - 6 * 30 * 24 * 60 * 60 * 1000)) badges.push('experienced');

  // Fetch provider statistics
  const { data: responses } = await supabase
    .from('responses')
    .select('id, is_accepted, request:requests(status)')
    .eq('provider_id', params.id) as { data: Array<{ id: string; is_accepted: boolean; request: { status: string } | null }> | null };

  // Calculate statistics
  const totalResponses = responses?.length || 0;
  const acceptedResponses = responses?.filter(r => r.is_accepted).length || 0;
  const completedOrders = responses?.filter(
    r => r.is_accepted && r.request?.status === 'completed'
  ).length || 0;
  const completionRate = acceptedResponses > 0
    ? Math.round((completedOrders / acceptedResponses) * 100)
    : 0;

  // Increment views (only if not own profile)
  if (!isOwnProvider) {
    await (supabase as any)
      .from('providers')
      .update({ views_count: (provider.views_count || 0) + 1 })
      .eq('id', params.id);
  }

  // Generate structured data
  const providerSchema = generateProviderSchema({
    id: provider.id,
    title: provider.title,
    description: provider.description,
    city: provider.city,
    rating: provider.rating,
    reviews_count: provider.reviews_count,
    price_from: provider.price_from,
    price_to: provider.price_to,
    avatar_url: provider.users?.avatar_url,
  });

  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: 'Головна', url: '/' },
    { name: 'Майстри', url: '/providers' },
    { name: getCategoryName(provider.categories, 'uk') || 'Послуги', url: `/categories/${provider.categories?.slug}` },
    { name: provider.users?.full_name || 'Майстер' },
  ]);

  // Generate review schemas
  const reviewSchemas = (reviews || []).slice(0, 5).map((review: any) =>
    generateReviewSchema({
      providerName: provider.users?.full_name || 'Майстер',
      authorName: review.users?.full_name || 'Користувач',
      rating: review.rating,
      comment: review.comment,
      createdAt: review.created_at,
    })
  );

  return (
    <div className="min-h-screen">
      {/* Track provider view for recommendations */}
      <ProviderViewTracker providerId={provider.id} categoryId={provider.category_id} />

      {/* JSON-LD Structured Data */}
      <JsonLd data={providerSchema} />
      <JsonLd data={breadcrumbSchema} />
      {reviewSchemas.map((schema, index) => (
        <JsonLd key={index} data={schema} />
      ))}

      {/* Hero section with gradient orb background */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8 relative">
          {/* Breadcrumb */}
          <nav className="inline-flex items-center gap-1 text-xs text-gray-400 mb-6 leading-none">
            <Link href="/" className="inline-flex items-center gap-0.5 hover:text-[#5b7eff] transition-colors">
              <Home size={12} />
              <T k="providers.profile.breadcrumb.home" />
            </Link>
            <span className="text-gray-300">/</span>
            <Link href="/providers" className="inline-flex items-center hover:text-[#5b7eff] transition-colors">
              <T k="providers.profile.breadcrumb.providers" />
            </Link>
            {provider.categories?.slug && (
              <>
                <span className="text-gray-300">/</span>
                <Link href={`/categories/${provider.categories.slug}`} className="inline-flex items-center hover:text-[#5b7eff] transition-colors">
                  <TranslatedCategoryName category={provider.categories} />
                </Link>
              </>
            )}
            <span className="text-gray-300">/</span>
            <span className="inline-flex items-center text-gray-600 font-medium truncate max-w-[200px]">{provider.users?.full_name || 'Майстер'}</span>
          </nav>

          {/* Provider header */}
          <div className="flex flex-col md:flex-row gap-6 items-start">
            <div className="relative">
              <Avatar
                src={provider.users?.avatar_url}
                name={provider.users?.full_name || ''}
                size="xl"
              />
              {/* Online indicator on avatar */}
              {isUserOnline(provider.users?.last_seen) && (
                <span className="absolute bottom-1 right-1 w-4 h-4 bg-[#22c55e] rounded-full border-2 border-white animate-pulse" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
                    {provider.users?.full_name || <T k="providers.profile.defaultName" />}
                  </h1>
                  <p className="text-gray-500 mt-1 text-base">{provider.title}</p>
                  <div className="flex items-center gap-3 mt-3">
                    <Rating value={provider.rating} size="md" />
                    <span className="text-gray-500 text-sm">
                      ({provider.reviews_count} <T k="providers.profile.reviewsCount" />)
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2 flex-shrink-0">
                  {provider.is_verified && (
                    <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium bg-[#22c55e]/10 text-[#22c55e] border border-[#22c55e]/15 rounded-full gap-1">
                      <CheckIcon size={14} />
                      <T k="providers.profile.status.verified" />
                    </span>
                  )}
                  {isUserOnline(provider.users?.last_seen) ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium bg-[#22c55e]/10 text-[#22c55e] border border-[#22c55e]/15 rounded-full gap-1">
                      <span className="w-2 h-2 bg-[#22c55e] rounded-full animate-pulse"></span>
                      <T k="providers.profile.status.online" />
                    </span>
                  ) : (
                    <span className="text-xs text-gray-600">
                      {formatLastSeen(provider.users?.last_seen)}
                    </span>
                  )}
                </div>
              </div>

              {/* Category & Location */}
              <div className="flex flex-wrap items-center gap-4 mt-4 text-gray-900">
                <span className="flex items-center gap-2">
                  <CategoryIcon category={provider.categories?.slug || 'repair'} className="text-[#5b7eff]" size={18} />
                  <TranslatedCategoryName category={provider.categories} />
                </span>
                <span className="flex items-center gap-2 text-gray-500">
                  <LocationIcon className="text-gray-500" size={18} />
                  {provider.city}
                </span>
                {provider.service_areas && provider.service_areas.length > 0 && (
                  <span className="text-sm text-gray-600">
                    (<T k="providers.profile.serviceAreas" />: {provider.service_areas.join(', ')})
                  </span>
                )}
              </div>

              {/* Native languages */}
              {(provider as any).native_languages && (provider as any).native_languages.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 mt-4">
                  <span className="text-sm text-gray-500"><T k="providers.profile.nativeLanguages" />:</span>
                  {((provider as any).native_languages as string[]).map((code: string) => (
                    <span key={code} className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium bg-emerald-50 text-emerald-600 border border-emerald-200 rounded-full">
                      {code === 'uk' ? 'Українська' :
                       code === 'ru' ? 'Русский' :
                       code === 'de' ? 'Deutsch' :
                       code === 'en' ? 'English' :
                       code === 'pl' ? 'Polski' :
                       code === 'cs' ? 'Čeština' :
                       code === 'ro' ? 'Română' :
                       code === 'bg' ? 'Български' :
                       code === 'hu' ? 'Magyar' :
                       code === 'tr' ? 'Türkçe' :
                       code === 'ka' ? 'ქართული' :
                       code === 'hy' ? 'Հայերեն' :
                       code}
                    </span>
                  ))}
                </div>
              )}

              {/* Languages spoken */}
              {(provider as any).languages_spoken && (provider as any).languages_spoken.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <span className="text-sm text-gray-500"><T k="providers.profile.spokenLanguages" />:</span>
                  {((provider as any).languages_spoken as string[]).map((code: string) => (
                    <span key={code} className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15 rounded-full">
                      {code === 'uk' ? 'Українська' :
                       code === 'ru' ? 'Русский' :
                       code === 'de' ? 'Deutsch' :
                       code === 'en' ? 'English' :
                       code === 'pl' ? 'Polski' :
                       code === 'cs' ? 'Čeština' :
                       code === 'ro' ? 'Română' :
                       code === 'bg' ? 'Български' :
                       code === 'hu' ? 'Magyar' :
                       code === 'tr' ? 'Türkçe' :
                       code === 'ka' ? 'ქართული' :
                       code === 'hy' ? 'Հայերեն' :
                       code}
                    </span>
                  ))}
                </div>
              )}

              {/* Skills */}
              {(provider as any).skills && (provider as any).skills.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <span className="text-sm text-gray-500"><T k="providerEdit.skillsLabel" />:</span>
                  {((provider as any).skills as string[]).map((skill: string) => (
                    <span key={skill} className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium bg-[#f3f4f6] text-gray-900 border border-gray-200 rounded-full">
                      {skill}
                    </span>
                  ))}
                </div>
              )}

              {/* Badges */}
              <div className="flex flex-wrap gap-2 mt-4">
                {badges.includes('top_master') && (
                  <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/15 rounded-full gap-1.5">
                    <Star size={14} className="fill-current" />
                    <T k="providers.profile.badges.topMaster" />
                  </span>
                )}
                {badges.includes('fast_responder') && (
                  <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium bg-[#22c55e]/10 text-[#22c55e] border border-[#22c55e]/15 rounded-full gap-1.5">
                    <Zap size={14} className="fill-current" />
                    <T k="providers.profile.badges.fastResponder" />
                  </span>
                )}
                {badges.includes('experienced') && (
                  <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15 rounded-full gap-1.5">
                    <T k="providers.profile.badges.experienced" />
                  </span>
                )}
                {provider.subscription_plan === 'pro' && (
                  <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15 rounded-full gap-1.5">
                    Pro
                  </span>
                )}
                {provider.subscription_plan === 'business' && (
                  <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/15 rounded-full gap-1.5">
                    Business
                  </span>
                )}
                {provider.has_gewerbe && (
                  <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15 rounded-full gap-1.5">
                    <DocumentIcon size={14} />
                    Gewerbe
                  </span>
                )}
                {provider.can_invoice && (
                  <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15 rounded-full gap-1.5">
                    <InvoiceIcon size={14} />
                    <T k="providers.profile.badges.canInvoice" />
                  </span>
                )}
                {provider.has_transport && (
                  <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15 rounded-full gap-1.5">
                    <TruckIcon size={14} />
                    <T k="providers.profile.badges.hasTransport" />
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main content area */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid lg:grid-cols-3 gap-4 lg:gap-8">
          {/* Main content */}
          <div className="lg:col-span-2 space-y-6">

            {/* Verified Shield */}
            {provider.is_verified && (
              <div className="bg-white/75 backdrop-blur-xl border border-[#22c55e]/20 rounded-2xl shadow-glass p-5 hover:bg-white/88 hover:border-[#22c55e]/30 transition-colors">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#22c55e]/10 flex items-center justify-center flex-shrink-0">
                    <ShieldCheck size={24} className="text-[#22c55e]" />
                  </div>
                  <div>
                    <h4 className="font-medium text-[#22c55e]"><T k="verified.shield.title" /></h4>
                    <p className="text-sm text-[#22c55e]/70 mt-0.5"><T k="verified.shield.subtitle" /></p>
                    <div className="flex flex-wrap gap-2 mt-3">
                      <span className="inline-flex items-center gap-1 text-xs bg-[#22c55e]/10 text-[#22c55e] px-2.5 py-0.5 rounded-full border border-[#22c55e]/15 font-medium">
                        <Check size={12} className="text-[#22c55e]" />
                        <T k="verified.shield.idChecked" />
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs bg-[#22c55e]/10 text-[#22c55e] px-2.5 py-0.5 rounded-full border border-[#22c55e]/15 font-medium">
                        <Check size={12} className="text-[#22c55e]" />
                        <T k="verified.shield.escrowAvailable" />
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs bg-[#22c55e]/10 text-[#22c55e] px-2.5 py-0.5 rounded-full border border-[#22c55e]/15 font-medium">
                        <Check size={12} className="text-[#22c55e]" />
                        <T k="verified.shield.disputeProtection" />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* About Me */}
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-6 hover:bg-white/88 hover:shadow-glass-hover hover:border-white/80 transition-colors">
              <h2 className="text-xl font-semibold text-[#111827] mb-4"><T k="providers.profile.aboutMeSection" /></h2>
              {provider.about_me ? (
                <AboutMeTranslation
                  originalText={provider.about_me}
                  translations={provider.description_translations}
                />
              ) : provider.description ? (
                <AboutMeTranslation
                  originalText={provider.description}
                  translations={provider.description_translations}
                />
              ) : (
                <p className="text-gray-500 italic text-sm"><T k="providers.profile.noAboutMe" /></p>
              )}
            </div>

            {/* Service Packages */}
            {servicePackages && servicePackages.length > 0 && (
              <ServicePackages packages={servicePackages as any} />
            )}

            {/* Video Introduction */}
            {provider.video_url && (
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-6 hover:bg-white/88 hover:shadow-glass-hover hover:border-white/80 transition-colors">
                <h2 className="text-xl font-semibold text-[#111827] mb-4"><T k="providers.profile.videoCard" /></h2>
                <div className="aspect-video rounded-xl overflow-hidden bg-gray-100 border border-gray-200">
                  {(() => {
                    let embedUrl: string | null = null;
                    const url = provider.video_url;
                    if (url.includes('youtube.com/watch')) {
                      embedUrl = url.replace('watch?v=', 'embed/');
                    } else if (url.includes('youtu.be/')) {
                      const videoId = url.split('youtu.be/')[1]?.split('?')[0];
                      if (videoId) embedUrl = `https://www.youtube.com/embed/${videoId}`;
                    } else if (url.includes('youtube.com/embed/')) {
                      embedUrl = url;
                    } else if (url.includes('vimeo.com/')) {
                      const vimeoId = url.match(/vimeo\.com\/(\d+)/)?.[1];
                      if (vimeoId) embedUrl = `https://player.vimeo.com/video/${vimeoId}`;
                    }
                    if (!embedUrl || (!embedUrl.startsWith('https://www.youtube.com/embed/') && !embedUrl.startsWith('https://player.vimeo.com/video/'))) {
                      return null;
                    }
                    return (
                      <iframe
                        src={embedUrl}
                        className="w-full h-full"
                        sandbox="allow-scripts allow-same-origin allow-presentation"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        title="Video introduction"
                        loading="lazy"
                      />
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Before/After Gallery */}
            {portfolioPairs && portfolioPairs.length > 0 && (
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-6 hover:bg-white/88 hover:shadow-glass-hover hover:border-white/80 transition-colors">
                <h2 className="text-xl font-semibold text-[#111827] mb-4"><T k="providers.profile.beforeAfter" /></h2>
                <div className="space-y-6">
                  {portfolioPairs.map((pair: any) => (
                    <div key={pair.id}>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <span className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2 block">
                            <T k="providerEdit.beforeImage" />
                          </span>
                          <div className="aspect-square rounded-xl bg-gray-100 overflow-hidden border border-gray-200">
                            <img src={pair.before_image_url} alt="Before" className="w-full h-full object-cover hover:scale-105 transition-transform duration-300" loading="lazy" />
                          </div>
                        </div>
                        <div>
                          <span className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2 block">
                            <T k="providerEdit.afterImage" />
                          </span>
                          <div className="aspect-square rounded-xl bg-gray-100 overflow-hidden border border-gray-200">
                            <img src={pair.after_image_url} alt="After" className="w-full h-full object-cover hover:scale-105 transition-transform duration-300" loading="lazy" />
                          </div>
                        </div>
                      </div>
                      {pair.caption && (
                        <p className="text-sm text-gray-500 mt-2 text-center">{pair.caption}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Portfolio */}
            {provider.portfolio_urls && provider.portfolio_urls.length > 0 && (
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-6 hover:bg-white/88 hover:shadow-glass-hover hover:border-white/80 transition-colors">
                <h2 className="text-xl font-semibold text-[#111827] mb-4"><T k="providers.profile.portfolio" /></h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {provider.portfolio_urls.map((url: string, i: number) => (
                    <div key={i} className="aspect-square rounded-xl bg-gray-100 overflow-hidden border border-gray-200 group">
                      <img src={url} alt={`Portfolio ${i + 1}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" decoding="async" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Certificates */}
            {provider.certificates && provider.certificates.length > 0 && (
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-6 hover:bg-white/88 hover:shadow-glass-hover hover:border-white/80 transition-colors">
                <h2 className="text-xl font-semibold text-[#111827] mb-4"><T k="providers.profile.certificates" /></h2>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {provider.certificates.map((url: string, i: number) => (
                    <div key={i} className="aspect-[3/4] rounded-xl bg-gray-100 overflow-hidden border border-gray-200 group">
                      <img src={url} alt={`Certificate ${i + 1}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" decoding="async" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* FAQ */}
            {provider.faq && Array.isArray(provider.faq) && provider.faq.length > 0 && (
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-6 hover:bg-white/88 hover:shadow-glass-hover hover:border-white/80 transition-colors">
                <h2 className="text-xl font-semibold text-[#111827] mb-4"><T k="providers.profile.faq" /></h2>
                <div className="space-y-4">
                  {provider.faq.map((item: any, i: number) => (
                    <div key={i} className="border-b border-gray-100 last:border-0 pb-4 last:pb-0">
                      <h3 className="font-medium text-[#111827] mb-1">{item.question}</h3>
                      <p className="text-sm text-gray-600 leading-relaxed">{item.answer}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* AI Review Summary */}
            {reviewSummary && (
              <div className="bg-[#6c8aff]/5 border border-[#6c8aff]/15 rounded-2xl p-5">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-base">✨</span>
                  <h3 className="text-sm font-semibold text-[#5b7eff]">
                    <T k="aiSummary.title" />
                  </h3>
                  <span className="text-xs text-gray-400">
                    (<T k="aiSummary.hint" /> {reviewSummaryCount})
                  </span>
                </div>
                <p className="text-sm text-gray-700 leading-relaxed italic">&ldquo;{reviewSummary}&rdquo;</p>
              </div>
            )}

            {/* Reviews */}
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-6 hover:bg-white/88 hover:border-white/80 transition-colors">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">
                <T k="providers.profile.reviews" /> ({provider.reviews_count})
              </h2>

              {reviews && reviews.length > 0 ? (
                <ReviewsList
                  reviews={reviews as any[]}
                  providerId={params.id}
                  isOwnProvider={isOwnProvider}
                />
              ) : (
                <p className="text-gray-600 text-center py-8">
                  <T k="providers.profile.noReviews" />
                </p>
              )}
            </div>

            {/* Google Reviews */}
            <GoogleReviews
              providerId={provider.id}
              googleRating={provider.google_rating}
              googleReviewsCount={provider.google_reviews_count || 0}
            />

            {/* Friend Recommendations */}
            <FriendRecommendations providerId={provider.id} />
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 space-y-4">
              {/* Contact Card */}
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-6">
                <div className="text-center mb-5">
                  <FormattedPrice
                    priceFrom={provider.price_from}
                    priceTo={provider.price_to}
                    priceUnit={provider.price_unit}
                    className="text-3xl font-bold text-[#111827]"
                  />
                </div>

                <ContactProviderButton
                  providerId={provider.id}
                  providerUserId={provider.user_id}
                  className="w-full mb-3 bg-[#6c8aff] hover:bg-[#5b7eff] text-white font-medium text-sm rounded-xl transition-colors"
                />

                <ProviderFavoriteButton providerId={provider.id} />

                <div className="mt-5 pt-5 border-t border-gray-100 space-y-3">
                  <div className="bg-white/72 backdrop-blur-md rounded-2xl p-4 flex items-center justify-between border border-white/55">
                    <span className="text-sm text-gray-500"><T k="providers.profile.views" /></span>
                    <span className="text-sm font-medium text-[#111827]">{provider.views_count}</span>
                  </div>
                  {provider.response_time_hours && (
                    <div className="bg-white/72 backdrop-blur-md rounded-2xl p-4 flex items-center justify-between border border-white/55">
                      <span className="text-sm text-gray-500"><T k="providers.profile.responseTime" /></span>
                      <span className="text-sm font-medium text-[#111827]">~{provider.response_time_hours} <T k="providers.profile.hours" /></span>
                    </div>
                  )}
                </div>
              </div>

              {/* Trust Score */}
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-5">
                <TrustScore
                  verificationStatus={provider.verification_status}
                  rating={provider.rating}
                  reviewsCount={provider.reviews_count}
                  completedOrders={completedOrders}
                  variant="full"
                />
              </div>

              {/* Quick info */}
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-5">
                <h3 className="text-xl font-semibold text-[#111827] mb-4"><T k="providers.profile.quickInfo" /></h3>
                <div className="space-y-3">
                  <div className="bg-white/72 backdrop-blur-md rounded-2xl p-4 flex items-center justify-between border border-white/55">
                    <span className="text-sm text-gray-500">Location</span>
                    <span className="text-sm font-medium text-[#111827]">{provider.city}</span>
                  </div>
                  <div className="bg-white/72 backdrop-blur-md rounded-2xl p-4 flex items-center justify-between border border-white/55">
                    <span className="text-sm text-gray-500">Rating</span>
                    <span className="text-sm font-medium text-[#111827]">{provider.rating.toFixed(1)}</span>
                  </div>
                  <div className="bg-white/72 backdrop-blur-md rounded-2xl p-4 flex items-center justify-between border border-white/55">
                    <span className="text-sm text-gray-500">Reviews</span>
                    <span className="text-sm font-medium text-[#111827]">{provider.reviews_count}</span>
                  </div>
                </div>
                {provider.city && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(provider.city + (provider.country ? ', ' + provider.country : ''))}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 flex items-center gap-2 text-sm text-[#5b7eff] hover:text-[#6c8aff] transition-colors"
                  >
                    <MapPin size={16} />
                    <T k="providers.profile.showOnMap" />
                  </a>
                )}
              </div>

              {/* Statistics */}
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-5">
                <h3 className="text-xl font-semibold text-[#111827] mb-4"><T k="providers.profile.statistics" /></h3>
                <div className="space-y-3">
                  <div className="bg-white/72 backdrop-blur-md rounded-2xl p-4 flex items-center justify-between border border-white/55">
                    <span className="text-sm text-gray-500"><T k="providers.profile.memberSince" /></span>
                    <span className="text-sm font-medium text-[#111827]">{new Date(provider.created_at).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</span>
                  </div>
                  <div className="bg-white/72 backdrop-blur-md rounded-2xl p-4 flex items-center justify-between border border-white/55">
                    <span className="text-sm text-gray-500"><T k="providers.profile.stats.completedOrders" /></span>
                    <span className="text-sm font-medium text-[#111827]">{completedOrders}</span>
                  </div>
                  <div className="bg-white/72 backdrop-blur-md rounded-2xl p-4 flex items-center justify-between border border-white/55">
                    <span className="text-sm text-gray-500"><T k="providers.profile.stats.responsesToRequests" /></span>
                    <span className="text-sm font-medium text-[#111827]">{totalResponses}</span>
                  </div>
                  {acceptedResponses > 0 && (
                    <div className="bg-white/72 backdrop-blur-md rounded-2xl p-4 flex items-center justify-between border border-white/55">
                      <span className="text-sm text-gray-500"><T k="providers.profile.stats.completionRate" /></span>
                      <span className={`text-sm font-medium ${
                        completionRate >= 80 ? 'text-[#22c55e]' :
                        completionRate >= 50 ? 'text-amber-400' : 'text-gray-500'
                      }`}>
                        {completionRate}%
                      </span>
                    </div>
                  )}
                  {provider.response_time_hours && (
                    <div className="bg-white/72 backdrop-blur-md rounded-2xl p-4 flex items-center justify-between border border-white/55">
                      <span className="text-sm text-gray-500"><T k="providers.profile.responseTime" /></span>
                      <span className="text-sm font-medium text-[#111827]">~{provider.response_time_hours} <T k="providers.profile.hours" /></span>
                    </div>
                  )}
                </div>
              </div>

              {/* Share */}
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-5">
                <ShareButtons
                  url={`${process.env.NEXT_PUBLIC_SITE_URL || 'https://nativo.eu'}/providers/${provider.id}`}
                  title={`${provider.users?.full_name || 'Майстер'} - ${getCategoryName(provider.categories, 'uk') || 'Послуги'} в ${provider.city}`}
                  description={provider.title}
                />
              </div>

              {/* QR Code */}
              <QRCode
                url={`${process.env.NEXT_PUBLIC_SITE_URL || 'https://nativo.eu'}/providers/${provider.id}`}
                providerName={provider.users?.full_name || provider.title}
              />

              {/* Delete provider profile — only shown to profile owner */}
              {isOwnProvider && (
                <div className="bg-white/75 backdrop-blur-xl border border-red-100/60 rounded-2xl shadow-glass p-4">
                  <DeleteProviderButton />
                </div>
              )}

              {/* Availability Calendar + Instant Booking */}
              <BookingCalendarSection
                providerId={provider.id}
                providerUserId={provider.user_id}
                providerName={provider.users?.full_name || provider.title}
                isOwnProvider={isOwnProvider}
                acceptsBookings={provider.accepts_bookings ?? false}
                instantBooking={!!(provider as any).instant_booking}
              />

              {/* Similar Providers */}
              <SimilarProviders
                providerId={provider.id}
                categoryId={provider.category_id}
                city={provider.city}
                limit={3}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
