import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, RefreshControl,
  TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { borderRadius, shadows } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { EmptyState } from '@/components/layout/EmptyState';
import { LoadingScreen } from '@/components/layout/LoadingScreen';

interface MyResponse {
  id: string;
  request_id: string;
  message: string;
  price: number | null;
  estimated_time: string | null;
  is_accepted: boolean;
  created_at: string;
  requests: {
    id: string;
    title: string;
    description: string | null;
    city: string | null;
    status: string;
    budget_from: number | null;
    budget_to: number | null;
    created_at: string;
    categories: { name_uk: string; name_ru: string; name_de: string; name_en: string } | null;
    users: { full_name: string | null; avatar_url: string | null } | null;
  } | null;
}

type ResponseStatus = 'accepted' | 'pending' | 'not_selected' | 'cancelled';

function getResponseStatus(response: MyResponse): ResponseStatus {
  if (response.is_accepted) return 'accepted';
  if (response.requests?.status === 'cancelled') return 'cancelled';
  if (response.requests?.status === 'completed') return 'not_selected';
  return 'pending';
}

export default function MyResponsesScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { t, language } = useTranslation();
  const locale = ({ uk: 'uk-UA', de: 'de-DE', ru: 'ru-RU', en: 'en-US' } as Record<string, string>)[language] || 'en-US';

  const [responses, setResponses] = useState<MyResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchResponses = useCallback(async () => {
    if (!user) return;

    // Get provider id
    const { data: prov } = await supabase
      .from('providers')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (!prov) {
      setLoading(false);
      return;
    }

    const { data } = await supabase
      .from('responses')
      .select(`
        id, request_id, message, price, estimated_time, is_accepted, created_at,
        requests (
          id, title, description, city, status, budget_from, budget_to, created_at,
          categories ( name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro ),
          users!requests_user_id_fkey ( full_name, avatar_url )
        )
      `)
      .eq('provider_id', prov.id)
      .order('created_at', { ascending: false });

    if (data) setResponses(data as unknown as MyResponse[]);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchResponses(); }, [fetchResponses]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchResponses();
    setRefreshing(false);
  }

  function getCategoryName(categories: NonNullable<MyResponse['requests']>['categories']): string {
    if (!categories) return '';
    const key = `name_${language}` as keyof typeof categories;
    return (categories[key] as string) || categories.name_en || categories.name_uk || '';
  }

  function formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString(locale, {
      day: '2-digit', month: 'short', year: 'numeric',
    });
  }

  function getStatusConfig(status: ResponseStatus): { label: string; color: string; bg: string; icon: keyof typeof Ionicons.glyphMap } {
    switch (status) {
      case 'accepted':
        return {
          label: t('myResponses.statusAccepted') || 'Accepted',
          color: colors.success,
          bg: colors.successBg,
          icon: 'checkmark-circle',
        };
      case 'cancelled':
        return {
          label: t('myResponses.statusCancelled') || 'Cancelled',
          color: colors.error,
          bg: colors.errorBg,
          icon: 'close-circle',
        };
      case 'not_selected':
        return {
          label: t('myResponses.statusNotSelected') || 'Not selected',
          color: colors.textMuted,
          bg: colors.borderLight,
          icon: 'ellipse-outline',
        };
      default:
        return {
          label: t('myResponses.statusPending') || 'Pending',
          color: colors.warning,
          bg: colors.warningBg,
          icon: 'time-outline',
        };
    }
  }

  if (loading) return <LoadingScreen />;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {t('myResponses.title') || 'My Responses'}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <FlatList
        data={responses}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.list, responses.length === 0 && { flex: 1 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        ListEmptyComponent={
          <EmptyState
            emoji="📋"
            title={t('myResponses.empty') || 'No responses yet'}
            subtitle={t('myResponses.emptySubtitle') || 'Respond to client requests to see them here'}
          />
        }
        renderItem={({ item }) => {
          const status = getResponseStatus(item);
          const statusConfig = getStatusConfig(status);
          const req = item.requests;

          return (
            <TouchableOpacity
              style={[styles.card, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
              onPress={() => router.push(`/(tabs)/requests/${item.request_id}`)}
              activeOpacity={0.7}
            >
              {/* Status badge */}
              <View style={[styles.statusBadge, { backgroundColor: statusConfig.bg }]}>
                <Ionicons name={statusConfig.icon} size={14} color={statusConfig.color} />
                <Text style={[styles.statusText, { color: statusConfig.color }]}>{statusConfig.label}</Text>
              </View>

              {/* Request info */}
              {req && (
                <>
                  {getCategoryName(req.categories) ? (
                    <Text style={[styles.categoryLabel, { color: colors.primary }]}>
                      {getCategoryName(req.categories)}
                    </Text>
                  ) : null}
                  <Text style={[styles.requestTitle, { color: colors.text }]} numberOfLines={2}>
                    {req.title}
                  </Text>
                  <View style={styles.metaRow}>
                    {req.city && (
                      <View style={styles.metaItem}>
                        <Ionicons name="location-outline" size={13} color={colors.textMuted} />
                        <Text style={[styles.metaText, { color: colors.textMuted }]}>{req.city}</Text>
                      </View>
                    )}
                    {(req.budget_from || req.budget_to) && (
                      <View style={styles.metaItem}>
                        <Ionicons name="cash-outline" size={13} color={colors.textMuted} />
                        <Text style={[styles.metaText, { color: colors.textMuted }]}>
                          {req.budget_from ? `${req.budget_from}` : '0'}–{req.budget_to ? `${req.budget_to}` : '?'}€
                        </Text>
                      </View>
                    )}
                  </View>
                </>
              )}

              {/* Divider */}
              <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />

              {/* My offer */}
              <View style={[styles.offerBox, { backgroundColor: colors.infoBg }]}>
                <Text style={[styles.offerLabel, { color: colors.primary }]}>
                  {t('myResponses.yourMessage') || 'Your message'}
                </Text>
                <Text style={[styles.offerMessage, { color: colors.text }]} numberOfLines={3}>
                  {item.message}
                </Text>
                <View style={styles.offerMeta}>
                  {item.price !== null && item.price !== undefined && (
                    <View style={styles.metaItem}>
                      <Ionicons name="pricetag-outline" size={13} color={colors.primary} />
                      <Text style={[styles.metaText, { color: colors.primary, fontWeight: '600' }]}>
                        {item.price}€
                      </Text>
                    </View>
                  )}
                  {item.estimated_time && (
                    <View style={styles.metaItem}>
                      <Ionicons name="time-outline" size={13} color={colors.primary} />
                      <Text style={[styles.metaText, { color: colors.primary }]}>{item.estimated_time}</Text>
                    </View>
                  )}
                </View>
              </View>

              {/* Footer */}
              <View style={styles.footer}>
                <Text style={[styles.dateText, { color: colors.textMuted }]}>
                  {t('myResponses.postedAt') || 'Submitted'}: {formatDate(item.created_at)}
                </Text>
                <View style={styles.viewLink}>
                  <Text style={[styles.viewLinkText, { color: colors.primary }]}>
                    {t('myResponses.viewRequest') || 'View request'}
                  </Text>
                  <Ionicons name="chevron-forward" size={14} color={colors.primary} />
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
        ListFooterComponent={<View style={{ height: 32 }} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  list: { padding: 16, gap: 12 },
  card: {
    borderRadius: borderRadius.xl,
    padding: 16,
    borderWidth: 1,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    marginBottom: 10,
    gap: 5,
  },
  statusText: { fontSize: 12, fontWeight: '600' },
  categoryLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  requestTitle: { fontSize: 16, fontWeight: '700', marginBottom: 8 },
  metaRow: { flexDirection: 'row', gap: 12, marginBottom: 4 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  metaText: { fontSize: 13 },
  divider: { height: 1, marginVertical: 12 },
  offerBox: {
    borderRadius: borderRadius.lg,
    padding: 12,
    marginBottom: 12,
  },
  offerLabel: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
  offerMessage: { fontSize: 14, lineHeight: 20 },
  offerMeta: { flexDirection: 'row', gap: 12, marginTop: 8 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateText: { fontSize: 12 },
  viewLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  viewLinkText: { fontSize: 13, fontWeight: '600' },
});
