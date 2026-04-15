import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, RefreshControl,
} from 'react-native';
import { Stack, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { borderRadius, shadows } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { RatingDisplay } from '@/components/ui/Rating';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nativo.de';

interface GoogleReview {
  id: string;
  author_name: string;
  author_photo_url: string | null;
  rating: number;
  text: string | null;
  time: string;
}

export default function GoogleReviewsScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { user } = useAuth();
  const [providerId, setProviderId] = useState<string | null>(null);
  const [googlePlaceId, setGooglePlaceId] = useState('');
  const [reviews, setReviews] = useState<GoogleReview[]>([]);
  const [googleRating, setGoogleRating] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    if (!user) return;

    const { data: provider } = await supabase
      .from('providers')
      .select('id, google_place_id, google_rating, google_reviews_count' as any)
      .eq('user_id', user.id)
      .eq('is_active', true)
      .single() as any;

    if (!provider) { setLoading(false); return; }
    setProviderId(provider.id);
    if (provider.google_place_id) setGooglePlaceId(provider.google_place_id);
    if (provider.google_rating) setGoogleRating(provider.google_rating);

    // Fetch existing Google reviews
    const { data: reviewsData } = await (supabase as any)
      .from('google_reviews')
      .select('*')
      .eq('provider_id', provider.id)
      .order('time', { ascending: false })
      .limit(20);

    if (reviewsData) setReviews(reviewsData as GoogleReview[]);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchData(); }, [fetchData]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }

  async function handleSavePlaceId() {
    if (!providerId || !googlePlaceId.trim()) return;
    setSaving(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${API_URL}/api/providers/${providerId}/google-reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({ google_place_id: googlePlaceId.trim() }),
      });

      if (!res.ok) throw new Error('Failed to save');

      Alert.alert(
        t('common.success') || 'Success',
        t('googleReviews.placeIdSaved') || 'Google Place ID saved successfully'
      );
    } catch (err: any) {
      Alert.alert(t('common.error') || 'Error', err.message);
    }
    setSaving(false);
  }

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }]}>
        <Stack.Screen options={{ headerShown: true, title: t('googleReviews.title') || 'Google Reviews', headerLeft: () => (<TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>) }} />
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{
        headerShown: true,
        title: t('googleReviews.title') || 'Google Reviews',
        headerBackTitle: t('common.back') || 'Back',
        headerLeft: () => (
          <TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
        ),
      }} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Google Integration Card */}
        <View style={[styles.infoCard, shadows.sm, { backgroundColor: colors.surface }]}>
          <View style={styles.googleIcon}>
            <Text style={{ fontSize: 24 }}>G</Text>
          </View>
          <Text style={[styles.infoTitle, { color: colors.text }]}>{t('googleReviews.subtitle') || 'Import Google Reviews'}</Text>
          <Text style={[styles.infoText, { color: colors.textSecondary }]}>
            {t('googleReviews.description') || 'Connect your Google Business profile to display Google reviews on your provider page.'}
          </Text>
        </View>

        {/* Google Place ID */}
        <Input
          label={t('googleReviews.placeIdLabel') || 'Google Place ID'}
          placeholder="ChIJ..."
          value={googlePlaceId}
          onChangeText={setGooglePlaceId}
        />
        <Text style={[styles.helpText, { color: colors.textMuted }]}>
          {t('googleReviews.placeIdHelp') || 'Find your Place ID at developers.google.com/maps/documentation/places/web-service/place-id'}
        </Text>

        <Button
          title={t('googleReviews.savePlaceId') || 'Save Place ID'}
          onPress={handleSavePlaceId}
          loading={saving}
          fullWidth
          variant={googlePlaceId.trim() ? 'primary' : 'secondary'}
          style={{ marginTop: 8, marginBottom: 24 }}
        />

        {/* Stats */}
        {googleRating && (
          <View style={[styles.statsCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Text style={[styles.statsTitle, { color: colors.textSecondary }]}>{t('googleReviews.stats') || 'Google Rating'}</Text>
            <View style={styles.statsRow}>
              <Text style={[styles.bigRating, { color: colors.primary }]}>{googleRating.toFixed(1)}</Text>
              <RatingDisplay rating={googleRating} count={reviews.length} size={18} />
            </View>
          </View>
        )}

        {/* Reviews List */}
        {reviews.length > 0 && (
          <View style={styles.reviewsSection}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {t('googleReviews.imported') || 'Imported Reviews'} ({reviews.length})
            </Text>
            {reviews.map((review) => (
              <View key={review.id} style={[styles.reviewCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <View style={styles.reviewHeader}>
                  <Avatar
                    uri={review.author_photo_url}
                    name={review.author_name}
                    size={36}
                  />
                  <View style={styles.reviewInfo}>
                    <Text style={[styles.reviewAuthor, { color: colors.text }]}>{review.author_name}</Text>
                    <RatingDisplay rating={review.rating} size={14} />
                  </View>
                  <Text style={[styles.reviewDate, { color: colors.textMuted }]}>
                    {new Date(review.time).toLocaleDateString()}
                  </Text>
                </View>
                {review.text && (
                  <Text style={[styles.reviewText, { color: colors.textSecondary }]} numberOfLines={3}>{review.text}</Text>
                )}
              </View>
            ))}
          </View>
        )}

        {reviews.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>📝</Text>
            <Text style={[styles.emptyText, { color: colors.text }]}>
              {t('googleReviews.noReviews') || 'No Google reviews imported yet'}
            </Text>
            <Text style={[styles.emptySubtext, { color: colors.textMuted }]}>
              {t('googleReviews.noReviewsHint') || 'Add your Google Place ID and reviews will be imported automatically'}
            </Text>
          </View>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: 16 },
  infoCard: {
    borderRadius: borderRadius.xl,
    padding: 20,
    alignItems: 'center',
    marginBottom: 20,
  },
  googleIcon: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#4285F4',
  },
  infoTitle: {
    fontSize: 18, fontWeight: '700',
    marginTop: 8, marginBottom: 4,
  },
  infoText: {
    fontSize: 14, textAlign: 'center', lineHeight: 20,
  },
  helpText: {
    fontSize: 12, marginTop: 4, lineHeight: 16,
  },
  statsCard: {
    borderRadius: borderRadius.xl,
    padding: 16,
    borderWidth: 1,
    marginBottom: 20,
  },
  statsTitle: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  statsRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bigRating: { fontSize: 36, fontWeight: '800' },
  reviewsSection: { marginTop: 8 },
  sectionTitle: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
  reviewCard: {
    borderRadius: borderRadius.lg,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
  },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  reviewInfo: { flex: 1, marginLeft: 10 },
  reviewAuthor: { fontSize: 14, fontWeight: '600' },
  reviewDate: { fontSize: 12 },
  reviewText: { fontSize: 14, lineHeight: 20 },
  emptyState: { alignItems: 'center', marginTop: 32 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
  emptySubtext: { fontSize: 14, textAlign: 'center', marginTop: 6, lineHeight: 20 },
});
