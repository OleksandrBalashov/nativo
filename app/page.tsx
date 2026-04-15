import Link from 'next/link';
import { Zap, ChevronRight } from 'lucide-react';
import { createServerClient } from '@/lib/supabase/server';
import { Button } from '@/components/ui/button';
import { CategoryCard } from '@/components/cards/CategoryCard';
import { ProviderCard } from '@/components/cards/ProviderCard';
import { RequestCard } from '@/components/cards/RequestCard';
import { HeroSearch } from '@/components/HeroSearch';
import { RecommendedProviders } from '@/components/RecommendedProviders';
import { NearbyProviders } from '@/components/NearbyProviders';
import { PopularInCity } from '@/components/PopularInCity';
import { generateOrganizationSchema, generateFAQSchema, JsonLd } from '@/lib/schema';
import { T } from '@/components/T';
import { PriceCalculator } from '@/components/PriceCalculator';
import { RevealSection } from '@/components/RevealSection';
import {
  HeroBadge,
  HeroTitle,
  HeroSubtitle,
  QuickLinks,
  HeroStats,
  SectionBadge,
  SectionTitle,
  ViewAllButton,
  CTASection,
} from '@/components/HomeContent';
import { COUNTRY_LANGUAGES } from '@/types';
import { getTranslations } from '@/lib/i18n/server';

export default async function HomePage() {
  const supabase = await createServerClient();
  const t = await getTranslations();

  // Schema.org structured data
  const organizationSchema = generateOrganizationSchema();
  const faqSchema = generateFAQSchema([
    {
      question: t('home.faq.q1'),
      answer: t('home.faq.a1'),
    },
    {
      question: t('home.faq.q2'),
      answer: t('home.faq.a2'),
    },
    {
      question: t('home.faq.q3'),
      answer: t('home.faq.a3'),
    },
    {
      question: t('home.faq.q4'),
      answer: t('home.faq.a4'),
    },
  ]);

  // Check for personalized data
  const { data: { user } } = await supabase.auth.getUser();
  let preferredCategories: number[] = [];
  let userCity: string | null = null;
  let userNativeLangs: string[] = [];
  let userAdditionalLangs: string[] = [];
  let userCountry: string | null = null;
  if (user) {
    const { data: userData } = await supabase
      .from('users')
      .select('preferred_categories, city, preferred_service_language, native_languages, additional_languages, country')
      .eq('id', user.id)
      .single() as { data: any };
    if (userData) {
      preferredCategories = (userData as any).preferred_categories || [];
      userCity = userData.city || null;
      userNativeLangs = userData.native_languages || [];
      userAdditionalLangs = userData.additional_languages || [];
      userCountry = userData.country || null;
    }
  }

  // Fetch categories
  const { data: categories } = await supabase
    .from('categories')
    .select('*')
    .is('parent_id', null)
    .eq('is_active', true)
    .order('sort_order')
    .limit(8);

  // Fetch top providers — personalized if user has preferred categories
  let providerQuery = supabase
    .from('providers')
    .select('*, users!providers_user_id_fkey(full_name, avatar_url, email), categories(slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro)')
    .eq('is_active', true);

  if (preferredCategories.length > 0) {
    providerQuery = providerQuery.in('category_id', preferredCategories);
  }

  const { data: rawProviders } = await providerQuery
    .order('rating', { ascending: false })
    .limit(8);

  // Sort providers by language tier, then by rating
  let providers = (rawProviders || []) as any[];
  if (userNativeLangs.length > 0 || userAdditionalLangs.length > 0) {
    const countryLang = userCountry ? COUNTRY_LANGUAGES[userCountry] || null : null;
    providers = providers.map(p => {
      const langs: string[] = p.languages_spoken || [];
      let tier = 5;
      if (userNativeLangs.some((l: string) => langs.includes(l))) tier = 1;
      else if (userAdditionalLangs.some((l: string) => langs.includes(l))) tier = 2;
      else if (countryLang && langs.includes(countryLang)) tier = 3;
      else if (langs.includes('en')) tier = 4;
      return { ...p, language_tier: tier };
    }).sort((a, b) => {
      if (a.language_tier !== b.language_tier) return a.language_tier - b.language_tier;
      return (b.rating || 0) - (a.rating || 0);
    });
  }
  providers = providers.slice(0, 4);

  // Fetch recent requests
  const { data: requests } = await supabase
    .from('requests')
    .select('*, users!requests_user_id_fkey(full_name), categories(slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro)')
    .eq('status', 'open')
    .order('created_at', { ascending: false })
    .limit(4);

  return (
    <div className="min-h-full">
      {/* JSON-LD Structured Data */}
      <JsonLd data={organizationSchema} />
      <JsonLd data={faqSchema} />

      {/* Hero Section */}
      <section className="relative overflow-hidden text-gray-900">
        {/* Decorative orbs */}
        <div className="absolute top-[-200px] left-1/2 -translate-x-1/2 w-[900px] h-[600px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.06)_0%,_transparent_65%)] pointer-events-none" />
        <div className="absolute top-[100px] left-[10%] w-[300px] h-[300px] bg-[#6c8aff] rounded-full blur-[150px] opacity-[0.03] pointer-events-none" />
        <div className="absolute top-[200px] right-[10%] w-[250px] h-[250px] bg-[#22c55e] rounded-full blur-[120px] opacity-[0.02] pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 md:py-36">
          <div className="text-center max-w-4xl mx-auto">
            {/* Badge */}
            <div className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-[#6c8aff]/8 border border-gray-200 mb-10 backdrop-blur-sm">
              <span className="w-2 h-2 bg-[#22c55e] rounded-full animate-pulse-soft" />
              <HeroBadge />
            </div>

            <HeroTitle />
            <HeroSubtitle />

            {/* Search */}
            <div className="mt-2">
              <HeroSearch />
            </div>

            {/* Quick links */}
            <QuickLinks />

            {/* Stats */}
            <HeroStats />
          </div>
        </div>
      </section>

      {/* Quick Request CTA */}
      <section className="py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Link
            href="/requests/quick"
            className="group flex items-center justify-between p-6 md:p-7 rounded-2xl bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass hover:bg-white/88 hover:shadow-glass-hover hover:-translate-y-0.5 transition-all duration-500"
          >
            <div className="flex items-center gap-5">
              <div className="w-14 h-14 rounded-2xl bg-[#f3f4f6] flex items-center justify-center group-hover:scale-105 transition-transform duration-500">
                <Zap size={24} className="text-[#6c8aff]" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 text-lg"><T k="quickRequest.homeCta" /></h3>
                <p className="text-sm text-gray-500 mt-0.5"><T k="quickRequest.homeCtaDesc" /></p>
              </div>
            </div>
            <ChevronRight size={20} className="text-gray-500 group-hover:text-gray-500 group-hover:translate-x-1.5 transition-all duration-300" />
          </Link>
        </div>
      </section>

      {/* Categories */}
      <section className="py-20 md:py-28 section-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <RevealSection>
          <div className="text-center mb-16">
            <span className="badge-primary-light"><SectionBadge translationKey="home.categories.badge" /></span>
            <h2 className="text-3xl sm:text-4xl font-bold text-heading-light tracking-tight"><SectionTitle translationKey="home.categories.title" /></h2>
            <p className="text-body-light mt-4 max-w-2xl mx-auto text-lg leading-relaxed">
              <T k="home.categories.subtitle" />
            </p>
          </div>
          </RevealSection>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 md:gap-6">
            {(categories as any[])?.map((category, index) => (
              <div key={category.id} style={{ animationDelay: `${index * 60}ms` }} className="animate-slide-up">
                <CategoryCard category={category} />
              </div>
            ))}
          </div>

          <ViewAllButton href="/categories" translationKey="home.categories.viewAll" light />
        </div>
      </section>

      {/* Gradient divider */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-px bg-gradient-to-r from-transparent via-black/[0.06] to-transparent" />
      </div>

      {/* Top Providers */}
      <section className="py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#22c55e]/8 text-[#22c55e] text-sm font-medium mb-5 border border-[#22c55e]/12">
              {preferredCategories.length > 0 ? <T k="onboarding.personalizedFor" /> : <SectionBadge translationKey="home.topProviders.badge" />}
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight"><SectionTitle translationKey="home.topProviders.title" /></h2>
            <p className="text-gray-500 mt-4 max-w-2xl mx-auto text-lg leading-relaxed">
              <T k="home.topProviders.subtitle" />
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-6">
            {(providers as any[])?.map((provider, index) => (
              <div key={provider.id} style={{ animationDelay: `${index * 100}ms` }} className="animate-slide-up">
                <ProviderCard provider={provider} />
              </div>
            ))}
          </div>

          {(!providers || providers.length === 0) && (
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-16 text-center shadow-glass">
              <div className="w-18 h-18 mx-auto mb-5 rounded-2xl bg-[#f3f4f6] flex items-center justify-center">
                <span className="text-4xl">✨</span>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3"><T k="home.topProviders.empty" /></h3>
              <p className="text-gray-500 mb-6"><T k="home.topProviders.emptySubtitle" /></p>
              <Link href="/become-provider">
                <Button className="rounded-2xl transition-all duration-300"><T k="profile.becomeProvider" /></Button>
              </Link>
            </div>
          )}

          {providers && providers.length > 0 && (
            <ViewAllButton href="/providers" translationKey="home.topProviders.viewAll" />
          )}
        </div>
      </section>

      {/* Nearby Providers */}
      <NearbyProviders limit={4} />

      {/* Popular in City */}
      <section className="py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <PopularInCity limit={4} />
        </div>
      </section>

      {/* Recommended Providers */}
      <section className="py-20 md:py-28 ">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <RecommendedProviders limit={3} />
        </div>
      </section>

      {/* Recent Requests */}
      <section className="py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-5 border border-[#6c8aff]/12"><SectionBadge translationKey="home.recentRequests.badge" /></span>
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight"><SectionTitle translationKey="home.recentRequests.title" /></h2>
            <p className="text-gray-500 mt-4 max-w-2xl mx-auto text-lg leading-relaxed">
              <T k="home.recentRequests.subtitle" />
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-6">
            {(requests as any[])?.map((request, index) => (
              <div key={request.id} style={{ animationDelay: `${index * 100}ms` }} className="animate-slide-up">
                <RequestCard request={request} />
              </div>
            ))}
          </div>

          {(!requests || requests.length === 0) && (
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-16 text-center shadow-glass">
              <div className="w-18 h-18 mx-auto mb-5 rounded-2xl bg-[#f3f4f6] flex items-center justify-center">
                <span className="text-4xl">📋</span>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3"><T k="home.recentRequests.empty" /></h3>
              <p className="text-gray-500 mb-6"><T k="home.recentRequests.emptySubtitle" /></p>
              <Link href="/requests/new">
                <Button className="rounded-2xl transition-all duration-300"><T k="requests.list.create" /></Button>
              </Link>
            </div>
          )}

          {requests && requests.length > 0 && (
            <ViewAllButton href="/requests" translationKey="home.recentRequests.viewAll" />
          )}
        </div>
      </section>

      {/* CTA for Providers */}
      <section className="relative py-24 md:py-32 overflow-hidden">
        <div className="absolute inset-0 " />
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#6c8aff]/10 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#6c8aff]/10 to-transparent" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-[#6c8aff] rounded-full blur-[200px] opacity-[0.05]" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <CTASection />
        </div>
      </section>

      {/* Price Calculator */}
      <section className="py-20 md:py-28 section-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <span className="badge-primary-light"><T k="prices.badge" /></span>
            <h2 className="text-3xl sm:text-4xl font-bold text-heading-light tracking-tight"><T k="prices.title" /></h2>
            <p className="text-body-light mt-4 max-w-2xl mx-auto text-lg leading-relaxed">
              <T k="prices.subtitle" />
            </p>
          </div>
          <div className="max-w-xl mx-auto">
            <PriceCalculator />
          </div>
        </div>
      </section>

      {/* Safety & Guarantee */}
      <section className="py-20 md:py-28 bg-gradient-section">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#22c55e]/8 text-[#22c55e] text-sm font-medium mb-5 border border-[#22c55e]/12"><T k="safety.badge" /></span>
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight"><T k="safety.title" /></h2>
            <p className="text-gray-500 mt-4 max-w-2xl mx-auto text-lg leading-relaxed">
              <T k="safety.subtitle" />
            </p>
          </div>

          <RevealSection animation="blur">
          <div className="grid sm:grid-cols-3 gap-6">
            {[
              { icon: '🔒', title: <T k="safety.escrow.title" />, description: <T k="safety.escrow.description" /> },
              { icon: '✅', title: <T k="safety.verified.title" />, description: <T k="safety.verified.description" /> },
              { icon: '⚖️', title: <T k="safety.disputes.title" />, description: <T k="safety.disputes.description" /> },
            ].map((item, i) => (
              <div key={i} className="rounded-2xl bg-white/75 backdrop-blur-xl border border-white/65 p-8 hover:bg-white/88 hover:border-white/80 hover:shadow-glass-hover hover:-translate-y-1 transition-all duration-500 shadow-glass h-full flex flex-col">
                <div className="w-14 h-14 rounded-2xl bg-[#f3f4f6] flex items-center justify-center mb-5 flex-shrink-0">
                  <span className="text-3xl">{item.icon}</span>
                </div>
                <h3 className="font-semibold text-lg text-gray-900 mb-3">{item.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed flex-1">{item.description}</p>
              </div>
            ))}
          </div>
          </RevealSection>

          <div className="text-center mt-12">
            <Link href="/providers?verified=true">
              <Button variant="outline" className="border-gray-200 text-gray-500 hover:bg-white hover:text-gray-900 rounded-2xl transition-all duration-300">
                <T k="safety.browseVerified" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* How it Works */}
      <section className="py-20 md:py-28 bg-[#f0f4ff] relative">
        <div className="absolute inset-0 dot-grid-light opacity-50 pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <span className="badge-primary-light"><T k="home.howItWorks.badge" /></span>
            <h2 className="text-3xl sm:text-4xl font-bold text-heading-light tracking-tight"><T k="home.howItWorks.title" /></h2>
            <p className="text-body-light mt-4 max-w-2xl mx-auto text-lg leading-relaxed">
              <T k="home.howItWorks.subtitle" />
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-8">
            {[
              { step: '01', icon: '🔍', title: <T k="home.howItWorks.step1Title" />, description: <T k="home.howItWorks.step1Desc" /> },
              { step: '02', icon: '💬', title: <T k="home.howItWorks.step2Title" />, description: <T k="home.howItWorks.step2Desc" /> },
              { step: '03', icon: '⭐', title: <T k="home.howItWorks.step3Title" />, description: <T k="home.howItWorks.step3Desc" /> },
            ].map((item, index) => (
              <div key={item.step} className="relative h-full">
                {index < 2 && (
                  <div className="hidden md:block absolute top-16 left-[60%] w-[80%] border-t border-dashed border-gray-200" />
                )}
                <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-10 text-center relative z-10 hover:bg-white/88 hover:border-white/80 hover:shadow-glass-hover hover:-translate-y-1 transition-all duration-500 h-full flex flex-col items-center">
                  <div className="w-18 h-18 mx-auto mb-5 rounded-2xl bg-[#f0f4ff] flex items-center justify-center text-3xl flex-shrink-0">
                    {item.icon}
                  </div>
                  <span className="text-xs font-bold text-[#5b7eff] uppercase tracking-widest"><T k="home.howItWorks.step" /> {item.step}</span>
                  <h3 className="text-xl font-semibold text-[#111827] mt-3 mb-4">{item.title}</h3>
                  <p className="text-gray-600 leading-relaxed flex-1">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
