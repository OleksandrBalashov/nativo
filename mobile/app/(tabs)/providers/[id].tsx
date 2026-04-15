import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Share, Alert, RefreshControl, Image, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { borderRadius, shadows } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { formatPriceRange, getCategoryName, formatRelativeTime } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { RatingDisplay } from '@/components/ui/Rating';
import { RatingBreakdown } from '@/components/ui/RatingBreakdown';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import { ReviewCard } from '@/components/cards/ReviewCard';
import { ReviewForm } from '@/components/forms/ReviewForm';
import { BookingForm } from '@/components/forms/BookingForm';
import { ProviderLevelBadge } from '@/components/ProviderLevelBadge';
import { ProviderCard } from '@/components/cards/ProviderCard';
import { AutoTranslate } from '@/components/AutoTranslate';
import { ServiceGuarantee, deriveGuarantees } from '@/components/ui/ServiceGuarantee';
import { cacheProvider, getCachedProviders } from '@/lib/offline-cache';
import { ServicePackages } from '@/components/ServicePackages';
import type { ServicePackage } from '@/components/ServicePackages';
import type { ProviderWithUser, ReviewWithUser } from '@/lib/types';

export default function ProviderDetailScreen() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language } = useTranslation();
  const { user } = useAuth();
  const [provider, setProvider] = useState<ProviderWithUser | null>(null);
  const [reviews, setReviews] = useState<ReviewWithUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFavorite, setIsFavorite] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [hasReviewed, setHasReviewed] = useState(false);
  const [showBookingForm, setShowBookingForm] = useState(false);
  const [similarProviders, setSimilarProviders] = useState<ProviderWithUser[]>([]);
  const [servicePackages, setServicePackages] = useState<ServicePackage[]>([]);

  const fetchData = useCallback(async () => {
    try {
      const [provRes, revRes] = await Promise.all([
        supabase
          .from('providers')
          .select('*, users!providers_user_id_fkey(full_name, avatar_url, email, phone, city, last_seen), categories(slug, name_uk, name_de, name_ru, name_en, name_tr, name_pl, name_ar, name_ro)')
          .eq('id', id)
          .single(),
        supabase
          .from('reviews')
          .select('*, users!reviews_user_id_fkey(full_name, avatar_url)')
          .eq('provider_id', id)
          .order('created_at', { ascending: false })
          .limit(10),
      ]);

      if (provRes.data) {
        const p = provRes.data as any;
        setProvider(p);
        // Cache the provider for offline viewing
        cacheProvider({
          id: p.id,
          title: p.title,
          city: p.city,
          rating: p.rating || 0,
          reviews_count: p.reviews_count || 0,
          price_from: p.price_from,
          price_to: p.price_to,
          description: p.description || null,
          avatar_url: p.users?.avatar_url || null,
          full_name: p.users?.full_name || null,
          category_name: p.categories?.name_en || p.categories?.name_uk || null,
          languages_spoken: p.languages_spoken || [],
          cachedAt: Date.now(),
        });
      }
      if (revRes.data) setReviews(revRes.data as any);

      // Fetch service packages
      const { data: pkgs } = await (supabase as any)
        .from('service_packages')
        .select('*')
        .eq('provider_id', id)
        .eq('is_active', true)
        .order('sort_order');
      if (pkgs) setServicePackages(pkgs as ServicePackage[]);

      // Fetch similar providers
      if (provRes.data) {
        const p = provRes.data as any;
        const { data: similar } = await supabase
          .from('providers')
          .select('*, users!providers_user_id_fkey(full_name, avatar_url, email), categories(slug, name_uk, name_de, name_ru, name_en, name_tr, name_pl, name_ar, name_ro)')
          .eq('category_id', p.category_id)
          .eq('is_active', true)
          .neq('id', id)
          .order('rating', { ascending: false })
          .limit(4);
        if (similar) setSimilarProviders(similar as any);
      }

      if (user) {
        const [favRes, revRes] = await Promise.all([
          supabase
            .from('favorites')
            .select('*')
            .eq('user_id', user.id)
            .eq('provider_id', id)
            .maybeSingle(),
          supabase
            .from('reviews')
            .select('id')
            .eq('user_id', user.id)
            .eq('provider_id', id)
            .maybeSingle(),
        ]);
        setIsFavorite(!!favRes.data);
        setHasReviewed(!!revRes.data);
      }
    } catch {
      // Network unavailable — try to show cached version
      if (!provider) {
        const cached = await getCachedProviders();
        const hit = cached.find((p) => p.id === id);
        if (hit) {
          // Convert minimal cached shape to ProviderWithUser-compatible object
          setProvider({
            ...hit,
            user_id: '',
            is_active: true,
            is_verified: false,
            category_id: null,
            languages_spoken: hit.languages_spoken,
            users: hit.full_name ? ({ full_name: hit.full_name, avatar_url: hit.avatar_url } as any) : null,
            categories: hit.category_name ? ({ name_en: hit.category_name } as any) : null,
          } as any);
        }
      }
    }
    setLoading(false);
  }, [id, user, provider]);

  useEffect(() => { fetchData(); }, [fetchData]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }

  async function toggleFavorite() {
    if (!user) return;
    if (isFavorite) {
      await supabase.from('favorites').delete().eq('user_id', user.id).eq('provider_id', id);
      setIsFavorite(false);
    } else {
      await supabase.from('favorites').insert({ user_id: user.id, provider_id: id });
      setIsFavorite(true);
    }
  }

  async function startConversation() {
    if (!user || !provider) return;
    const providerId = provider.user_id;
    // Check existing conversation
    const { data: existing } = await supabase
      .from('conversations')
      .select('id')
      .or(`and(participant_1.eq.${user.id},participant_2.eq.${providerId}),and(participant_1.eq.${providerId},participant_2.eq.${user.id})`)
      .maybeSingle();

    if (existing) {
      router.push(`/(tabs)/messages/${existing.id}`);
    } else {
      const { data: newConv } = await supabase
        .from('conversations')
        .insert({ participant_1: user.id, participant_2: providerId })
        .select('id')
        .single();
      if (newConv) router.push(`/(tabs)/messages/${newConv.id}`);
    }
  }

  async function shareProvider() {
    if (!provider) return;
    const name = provider.users?.full_name || 'Provider';
    await Share.share({
      title: name,
      message: `${name} on Nativo - ${provider.title}`,
    });
  }

  if (loading) return <LoadingScreen />;
  if (!provider) return null;

  const userName = provider.users?.full_name || 'Provider';
  const categoryName = getCategoryName(provider.categories, language);
  const isOwn = user?.id === provider.user_id;
  const canReview = user && !isOwn && !hasReviewed;

  // Online status based on last_seen
  const lastSeen = (provider.users as any)?.last_seen;
  const isOnline = lastSeen && (Date.now() - new Date(lastSeen).getTime()) < 5 * 60 * 1000;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: userName,
          headerBackTitle: t('common.back') || 'Back',
          headerLeft: () => (
            <TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}>
              <Ionicons name="arrow-back" size={24} color={colors.text} />
            </TouchableOpacity>
          ),
          headerRight: () => (
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity onPress={toggleFavorite}>
                <Ionicons
                  name={isFavorite ? 'heart' : 'heart-outline'}
                  size={24}
                  color={isFavorite ? colors.error : colors.text}
                />
              </TouchableOpacity>
              <TouchableOpacity onPress={shareProvider}>
                <Ionicons name="share-outline" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
          ),
        }}
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          <Avatar uri={provider.users?.avatar_url} name={userName} size={80} />
          <View style={styles.profileInfo}>
            <View style={styles.nameRow}>
              <Text style={[styles.name, { color: colors.text }]}>{userName}</Text>
              {provider.is_verified && (
                <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
              )}
            </View>
            <Text style={[styles.titleText, { color: colors.textSecondary }]}>{provider.title}</Text>
            {isOnline && (
              <View style={styles.onlineRow}>
                <View style={[styles.onlineDot, { backgroundColor: colors.success }]} />
                <Text style={[styles.onlineText, { color: colors.success }]}>{t('providers.online') || 'Online'}</Text>
              </View>
            )}
            <RatingDisplay rating={provider.rating} count={provider.reviews_count} size={16} />
          </View>
        </View>

        {/* Badges */}
        <View style={styles.badgeRow}>
          <ProviderLevelBadge
            isVerified={provider.is_verified}
            rating={provider.rating || 0}
            reviewsCount={provider.reviews_count || 0}
            completedOrders={(provider as any).completed_orders || 0}
            size="md"
          />
          <Badge label={categoryName} backgroundColor={colors.infoBg} color={colors.info} />
          <Badge
            label={provider.city}
            icon="📍"
            backgroundColor={colors.borderLight}
            color={colors.textSecondary}
          />
          {provider.has_gewerbe && (
            <Badge label={t('providers.profile.gewerbe') || 'Gewerbe'} icon="📋" backgroundColor={colors.successBg} color={colors.success} />
          )}
          {provider.can_invoice && (
            <Badge label={t('providers.profile.invoice') || 'Invoice'} icon="🧾" backgroundColor={colors.warningBg} color={colors.warning} />
          )}
          {provider.has_transport && (
            <Badge label={t('providers.profile.transport') || 'Transport'} icon="🚗" backgroundColor={colors.infoBg} color={colors.info} />
          )}
        </View>

        {/* Price */}
        <Card style={styles.priceCard}>
          <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>{t('providers.price') || 'Price'}</Text>
          <Text style={[styles.priceValue, { color: colors.primary }]}>
            {formatPriceRange(provider.price_from, provider.price_to, provider.price_unit, language)}
          </Text>
        </Card>

        {/* Description */}
        {provider.description && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('providers.description') || 'About'}</Text>
            <AutoTranslate text={provider.description} preTranslated={provider.description_translations ?? undefined} />
          </View>
        )}

        {/* Service Packages */}
        {servicePackages.length > 0 && (
          <ServicePackages packages={servicePackages} />
        )}

        {/* Service Areas */}
        {provider.service_areas && provider.service_areas.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('providers.serviceAreas') || 'Service Areas'}</Text>
            <View style={styles.areaRow}>
              {provider.service_areas.map((area, i) => (
                <Badge key={i} label={area} backgroundColor={colors.borderLight} color={colors.text} style={{ marginRight: 6, marginBottom: 6 }} />
              ))}
            </View>
          </View>
        )}

        {/* Languages Spoken */}
        {provider.languages_spoken && provider.languages_spoken.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('providers.languages') || 'Languages'}</Text>
            <View style={styles.areaRow}>
              {provider.languages_spoken.map((lang, i) => (
                <Badge key={i} label={lang} icon="🗣️" backgroundColor={colors.infoBg} color={colors.info} style={{ marginRight: 6, marginBottom: 6 }} />
              ))}
            </View>
          </View>
        )}

        {/* Portfolio */}
        {provider.portfolio_urls && provider.portfolio_urls.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('providers.portfolio') || 'Portfolio'}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {provider.portfolio_urls.map((url, i) => (
                <TouchableOpacity key={i} style={[styles.portfolioItem, { backgroundColor: colors.borderLight }]} activeOpacity={0.8}>
                  <Image source={{ uri: url }} style={styles.portfolioImage} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Stats */}
        <View style={[styles.statsRow, { backgroundColor: colors.borderLight }]}>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.text }]}>{provider.views_count}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{t('providers.views') || 'Views'}</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.text }]}>{provider.reviews_count}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{t('providers.reviews') || 'Reviews'}</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {provider.response_time_hours ? `${provider.response_time_hours}h` : '-'}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{t('providers.responseTime') || 'Response'}</Text>
          </View>
        </View>

        {/* Service Guarantees */}
        {(() => {
          const guarantees = deriveGuarantees(provider);
          if (guarantees.length === 0) return null;
          return (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {t('providers.serviceGuarantees') || 'Service Guarantees'}
              </Text>
              <ServiceGuarantee guarantees={guarantees} />
            </View>
          );
        })()}

        {/* Reviews */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t('providers.reviews') || 'Reviews'} ({provider.reviews_count})
          </Text>
          {reviews.length > 0 && (() => {
            const distribution: { [key: number]: number } = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
            reviews.forEach((r) => {
              const star = Math.round(r.rating);
              if (star >= 1 && star <= 5) {
                distribution[star] = (distribution[star] || 0) + 1;
              }
            });
            return (
              <RatingBreakdown
                averageRating={provider.rating || 0}
                totalReviews={provider.reviews_count || reviews.length}
                distribution={distribution}
              />
            );
          })()}
          {reviews.length === 0 ? (
            <Text style={[styles.noReviews, { color: colors.textMuted }]}>{t('providers.noReviews') || 'No reviews yet'}</Text>
          ) : (
            reviews.map((review) => (
              <ReviewCard
                key={review.id}
                review={review}
                providerId={provider.id}
                isProviderOwner={isOwn}
                onUpdate={fetchData}
              />
            ))
          )}
        </View>

        {/* Write Review */}
        {canReview && (
          <View style={styles.section}>
            {showReviewForm ? (
              <Card>
                <ReviewForm
                  providerId={provider.id}
                  onSuccess={() => {
                    setShowReviewForm(false);
                    setHasReviewed(true);
                    fetchData();
                  }}
                />
              </Card>
            ) : (
              <Button
                title={t('reviews.writeReview') || 'Write a Review'}
                onPress={() => setShowReviewForm(true)}
                variant="secondary"
                fullWidth
                icon={<Ionicons name="star-outline" size={16} color={colors.primary} />}
              />
            )}
          </View>
        )}

        {/* Booking Form */}
        {showBookingForm && (
          <View style={styles.section}>
            <Card>
              <BookingForm
                providerId={provider.id}
                onSuccess={() => {
                  setShowBookingForm(false);
                  router.push('/bookings');
                }}
              />
            </Card>
          </View>
        )}

        {/* Similar Providers */}
        {similarProviders.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('providers.similar.title') || 'Similar Specialists'}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {similarProviders.map((sp) => (
                <View key={sp.id} style={{ width: 260, marginRight: 12 }}>
                  <ProviderCard
                    provider={sp}
                    onPress={() => router.push(`/(tabs)/providers/${sp.id}`)}
                    compact
                  />
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>
      </KeyboardAvoidingView>

      {/* Bottom Action Bar */}
      <View style={[styles.bottomBar, shadows.lg, { backgroundColor: colors.surface, borderTopColor: colors.borderLight }]}>
        <View style={styles.bottomPrice}>
          <Text style={[styles.bottomPriceLabel, { color: colors.textSecondary }]}>{t('providers.price') || 'Price'}</Text>
          <Text style={[styles.bottomPriceValue, { color: colors.primary }]}>
            {formatPriceRange(provider.price_from, provider.price_to, provider.price_unit, language)}
          </Text>
        </View>
        <Button
          title={t('providers.contact') || 'Contact'}
          onPress={startConversation}
          size="md"
          variant="secondary"
          icon={<Ionicons name="chatbubble-outline" size={16} color={colors.primary} />}
          style={{ marginLeft: 8 }}
        />
        <Button
          title={t('bookings.book') || 'Book'}
          onPress={() => setShowBookingForm(!showBookingForm)}
          size="md"
          icon={<Ionicons name="calendar-outline" size={16} color="#fff" />}
          style={{ marginLeft: 8 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  profileHeader: {
    flexDirection: 'row', padding: 16, alignItems: 'center',
  },
  profileInfo: { flex: 1, marginLeft: 16 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontSize: 20, fontWeight: '800' },
  titleText: { fontSize: 14, marginTop: 2, marginBottom: 6 },
  badgeRow: {
    flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, gap: 6,
  },
  priceCard: { marginHorizontal: 16, marginTop: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  priceLabel: { fontSize: 14 },
  priceValue: { fontSize: 22, fontWeight: '800' },
  section: { paddingHorizontal: 16, marginTop: 20 },
  sectionTitle: { fontSize: 18, fontWeight: '700', marginBottom: 10 },
  descriptionText: { fontSize: 15, lineHeight: 22 },
  areaRow: { flexDirection: 'row', flexWrap: 'wrap' },
  statsRow: {
    flexDirection: 'row', marginHorizontal: 16, marginTop: 20,
    borderRadius: borderRadius.xl, padding: 16,
  },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '800' },
  statLabel: { fontSize: 12, marginTop: 4 },
  portfolioItem: {
    width: 120, height: 120, borderRadius: borderRadius.lg,
    overflow: 'hidden', marginRight: 10,
  },
  portfolioImage: { width: 120, height: 120, borderRadius: borderRadius.lg },
  onlineRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2, marginBottom: 4 },
  onlineDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  onlineText: { fontSize: 12, fontWeight: '600' },
  noReviews: { fontSize: 14, fontStyle: 'italic' },
  bottomBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'center',
    padding: 16,
    paddingBottom: 32, borderTopWidth: 1,
  },
  bottomPrice: {},
  bottomPriceLabel: { fontSize: 12 },
  bottomPriceValue: { fontSize: 18, fontWeight: '800' },
});
