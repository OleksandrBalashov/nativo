'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Rating } from '@/components/ui/rating';
import { Button } from '@/components/ui/button';
import { formatPriceRange, getCategoryName } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import { Loader2, MessageCircle, Languages, Clock } from 'lucide-react';
import { useChat } from '@/components/providers/ChatProvider';
import { createClient } from '@/lib/supabase/client';
import { TranslatedCategoryName } from '@/components/TranslatedCategoryName';
import { AutoTranslatedText } from '@/components/AutoTranslatedText';
import { FavoriteButton } from '@/components/FavoriteButton';
import type { ProviderWithUser } from '@/types';
import { SERVICE_LANGUAGES } from '@/types';
import { ProviderLevel } from '@/components/ProviderLevel';

interface ProviderCardProps {
  provider: ProviderWithUser;
  showContact?: boolean;
  showDistance?: boolean;
  currentUserId?: string | null;
}

// Check if provider was active recently (within 24 hours)
function isRecentlyActive(provider: any): boolean {
  const lastActive = provider.last_activity_at || provider.updated_at;
  if (!lastActive) return false;
  const diff = Date.now() - new Date(lastActive).getTime();
  return diff < 24 * 60 * 60 * 1000; // 24 hours
}

function getActivityLabel(provider: any, t: (key: string) => string): string | null {
  const lastActive = provider.last_activity_at || provider.updated_at;
  if (!lastActive) return null;
  const diffHours = (Date.now() - new Date(lastActive).getTime()) / (1000 * 60 * 60);
  if (diffHours < 1) return t('providers.card.activeNow');
  if (diffHours < 24) return t('providers.card.activeToday');
  if (diffHours < 72) return t('providers.card.activeRecently');
  return null;
}

export function ProviderCard({ provider, showContact = true, showDistance = false, currentUserId }: ProviderCardProps) {
  const { t, language } = useTranslation();
  const { openNewChat } = useChat();
  const router = useRouter();
  const [contactLoading, setContactLoading] = useState(false);
  const isOwnCard = currentUserId ? currentUserId === provider.user_id : false;
  const activityLabel = getActivityLabel(provider, t);
  const categoryName = getCategoryName(provider.categories, language);

  async function handleContact(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setContactLoading(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push(`/login?redirect=/providers`);
        return;
      }
      if (user.id === provider.user_id) return;
      await openNewChat(provider.user_id);
    } catch (err) {
      console.error('Error starting chat:', err);
    } finally {
      setContactLoading(false);
    }
  }

  function handleCardClick() {
    router.push(`/providers/${provider.id}`);
  }

  // Schema.org structured data for this provider
  const schemaData = {
    '@type': 'Service',
    name: provider.title || categoryName,
    provider: {
      '@type': 'LocalBusiness',
      name: provider.users?.full_name || t('providers.card.defaultName'),
      ...(provider.city && { address: { '@type': 'PostalAddress', addressLocality: provider.city, addressCountry: (provider as any).country || 'DE' } }),
      ...(provider.rating && { aggregateRating: { '@type': 'AggregateRating', ratingValue: provider.rating, reviewCount: provider.reviews_count || 0, bestRating: 5 } }),
    },
    ...(categoryName && { serviceType: categoryName }),
    ...(provider.price_from && { offers: { '@type': 'Offer', priceCurrency: 'EUR', price: provider.price_from, ...(provider.price_to && { highPrice: provider.price_to }) } }),
    areaServed: provider.city || undefined,
  };

  return (
    <article
      itemScope
      itemType="https://schema.org/Service"
      tabIndex={0}
      onClick={handleCardClick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleCardClick(); } }}
      aria-label={`${provider.users?.full_name || t('providers.card.defaultName')} — ${categoryName || t('providers.card.defaultCategory')}${provider.city ? `, ${provider.city}` : ''}`}
      className={`group relative overflow-hidden rounded-2xl bg-white/75 backdrop-blur-xl border transition-all duration-500 ease-out hover:bg-white/88 hover:shadow-glass-hover hover:-translate-y-1 cursor-pointer focus-visible:ring-2 focus-visible:ring-[#6c8aff] focus-visible:ring-offset-2 outline-none flex flex-col shadow-glass ${isOwnCard ? 'border-[#6c8aff]/35 ring-1 ring-[#6c8aff]/10 hover:border-[#6c8aff]/50' : (provider as any).is_promoted ? 'border-amber-500/30 hover:border-amber-500/50 glow-blue' : 'border-white/65 hover:border-white/82'}`}
    >
      {/* Own card indicator */}
      {isOwnCard && (
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-[#6c8aff]" />
      )}
      {/* Promoted indicator */}
      {!isOwnCard && (provider as any).is_promoted && (
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-amber-500/50" />
      )}

      <div className="relative p-5 flex flex-col flex-1">
        <div className="flex gap-4">
          {/* Avatar */}
          <div className="relative flex-shrink-0">
            <Avatar
              src={provider.users?.avatar_url}
              name={provider.users?.full_name || t('providers.card.defaultName')}
              size="lg"
              className="relative ring-2 ring-white/[0.04]"
            />
            {/* Online/active indicator dot */}
            {isRecentlyActive(provider) && (
              <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-[#22c55e] border-2 border-white rounded-full" aria-label={t('providers.card.activeNow')} />
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0" itemScope itemProp="provider" itemType="https://schema.org/LocalBusiness">
            <div className="flex items-center gap-2">
              <h3 itemProp="name" className="font-medium text-gray-900 group-hover:text-[#5b7eff] transition-colors duration-300 truncate">
                {provider.users?.full_name || t('providers.card.defaultName')}
              </h3>
              {isOwnCard && (
                <span className="inline-flex items-center shrink-0 px-2 py-0.5 text-xs font-medium bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15 rounded-full whitespace-nowrap">
                  {t('providers.card.you')}
                </span>
              )}
              {/* Activity label */}
              {activityLabel && !isOwnCard && (
                <span className="inline-flex items-center gap-1 shrink-0 px-2 py-0.5 text-xs font-medium bg-[#22c55e]/10 text-[#22c55e] rounded-full whitespace-nowrap">
                  <Clock size={10} />
                  {activityLabel}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 mt-1" itemProp="aggregateRating" itemScope itemType="https://schema.org/AggregateRating">
              <meta itemProp="ratingValue" content={String(provider.rating || 0)} />
              <meta itemProp="reviewCount" content={String(provider.reviews_count || 0)} />
              <meta itemProp="bestRating" content="5" />
              <Rating value={provider.rating} size="sm" />
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              {t('providers.card.reviews', { count: provider.reviews_count })}
            </p>

            {/* Category & City */}
            <div className="flex items-center gap-2 mt-2 text-sm">
              <span className="font-medium text-[#5b7eff]" itemProp="makesOffer" itemScope itemType="https://schema.org/Offer">
                <span itemProp="itemOffered" itemScope itemType="https://schema.org/Service">
                  <span itemProp="name">
                    <TranslatedCategoryName category={provider.categories} fallback={t('providers.card.defaultCategory')} />
                  </span>
                </span>
              </span>
              <span className="text-gray-300" aria-hidden="true">•</span>
              <span className="text-gray-500" itemProp="address" itemScope itemType="https://schema.org/PostalAddress">
                <span itemProp="addressLocality">{provider.city}</span>
              </span>
              {showDistance && (provider as any).distance_km != null && (
                <>
                  <span className="text-gray-300" aria-hidden="true">•</span>
                  <span className="text-gray-500">
                    {(provider as any).distance_km < 1
                      ? '< 1 km'
                      : `${Math.round((provider as any).distance_km)} km`}
                  </span>
                </>
              )}
            </div>

            {/* Languages spoken */}
            {(provider as any).languages_spoken && (provider as any).languages_spoken.length > 0 && (
              <div className="flex items-center gap-1 mt-2 flex-wrap" aria-label={t('providers.card.languagesSpoken')}>
                <span className="text-xs text-gray-500 mr-0.5" aria-hidden="true">🗣</span>
                {((provider as any).languages_spoken as string[]).slice(0, 4).map((code) => {
                  const langDef = SERVICE_LANGUAGES.find((l) => l.code === code);
                  const label = langDef ? langDef[`label_${language}` as keyof typeof langDef] || langDef.label_en : code;
                  return (
                    <span key={code} className="inline-flex items-center px-1.5 py-0.5 text-xs bg-[#f3f4f6] rounded-md text-gray-500" itemProp="knowsLanguage">
                      {label}
                    </span>
                  );
                })}
                {(provider as any).languages_spoken.length > 4 && (
                  <span className="text-xs text-gray-500">+{(provider as any).languages_spoken.length - 4}</span>
                )}
              </div>
            )}

            {/* Badges */}
            <div className="flex flex-wrap gap-1.5 mt-2" role="list" aria-label={t('providers.card.badges')}>
              {provider.is_verified && (
                <span role="listitem" className="inline-flex items-center px-2 py-0.5 text-xs font-medium bg-[#22c55e]/10 text-[#4ade80] border border-[#22c55e]/15 rounded-full whitespace-nowrap">
                  ✓ {t('providers.card.verifiedBadge')}
                </span>
              )}
              <ProviderLevel isVerified={provider.is_verified} rating={provider.rating || 0} reviewsCount={provider.reviews_count || 0} completedOrders={(provider as any).completed_orders || 0} size="sm" />
              {!provider.is_verified && (provider as any).verification_status === 'pending' && (
                <span role="listitem" className="inline-flex items-center px-2 py-0.5 text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/15 rounded-full whitespace-nowrap">
                  ⏳ {t('providers.card.pendingBadge')}
                </span>
              )}
              {(provider as any).language_match && (
                <span role="listitem" className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-500 border border-blue-500/15 whitespace-nowrap">
                  <Languages size={12} />
                  {t('providers.speaksYourLanguage')}
                </span>
              )}
              {provider.rating > 4.8 && provider.reviews_count > 10 && (
                <span role="listitem" className="inline-flex items-center px-2 py-0.5 text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/15 rounded-full whitespace-nowrap">
                  ⭐ {t('providers.profile.badges.topMaster')}
                </span>
              )}
              {provider.response_time_hours != null && provider.response_time_hours < 1 && (
                <span role="listitem" className="inline-flex items-center px-2 py-0.5 text-xs font-medium bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15 rounded-full whitespace-nowrap">
                  ⚡ {t('providers.profile.badges.fastResponder')}
                </span>
              )}
              {(provider as any).subscription_plan === 'pro' && (
                <span role="listitem" className="inline-flex items-center px-2 py-0.5 text-xs font-medium bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15 rounded-full whitespace-nowrap">
                  ★ Pro
                </span>
              )}
              {(provider as any).subscription_plan === 'business' && (
                <span role="listitem" className="inline-flex items-center px-2 py-0.5 text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/15 rounded-full whitespace-nowrap">
                  ★ Business
                </span>
              )}
              {provider.has_gewerbe && (
                <span role="listitem" className="inline-flex items-center px-2 py-0.5 text-xs font-medium bg-[#f3f4f6] text-gray-500 border border-gray-200 rounded-full whitespace-nowrap">
                  Gewerbe
                </span>
              )}
            </div>

            {/* Title / Description */}
            <div className="mt-2" itemProp="description">
              <p className="text-sm text-gray-500 line-clamp-2 leading-relaxed">
                <AutoTranslatedText originalText={provider.title} />
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="flex items-center justify-between mt-auto pt-4 border-t border-gray-200">
          <div className="flex items-baseline gap-2" itemProp="makesOffer" itemScope itemType="https://schema.org/Offer">
            <meta itemProp="priceCurrency" content="EUR" />
            {provider.price_from && <meta itemProp="price" content={String(provider.price_from)} />}
            <span className="text-xs text-gray-500 uppercase tracking-wider leading-none">{t('providers.card.from')}</span>
            <span className="text-xl font-medium text-gray-900 leading-none">
              {formatPriceRange(provider.price_from ?? undefined, provider.price_to ?? undefined, provider.price_unit, t)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {showContact && (
              <button
                onClick={handleContact}
                disabled={contactLoading}
                aria-label={`${t('providers.card.contact')} ${provider.users?.full_name || ''}`}
                className="inline-flex items-center px-4 py-2 text-sm font-medium bg-[#6c8aff] hover:bg-[#5b7eff] text-white rounded-2xl transition-colors duration-300 disabled:opacity-50"
              >
                {contactLoading ? (
                  <Loader2 size={16} className="mr-1.5 animate-spin" />
                ) : (
                  <MessageCircle size={16} className="mr-1.5" />
                )}
                {t('providers.card.contact')}
              </button>
            )}
            <FavoriteButton providerId={provider.id} />
          </div>
        </footer>
      </div>
    </article>
  );
}
