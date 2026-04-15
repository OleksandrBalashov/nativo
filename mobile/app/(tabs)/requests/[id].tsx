import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Alert, RefreshControl, TouchableOpacity,
  TextInput, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { borderRadius, shadows } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { formatRelativeTime, statusColors, statusLabels, getCategoryName, formatDate } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Avatar } from '@/components/ui/Avatar';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import type { RequestWithRelations, Response, User, Provider } from '@/lib/types';

type ResponseWithProvider = Response & {
  providers: (Provider & { users: User | null }) | null;
};

export default function RequestDetailScreen() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language } = useTranslation();
  const { user } = useAuth();
  const [request, setRequest] = useState<RequestWithRelations | null>(null);
  const [responses, setResponses] = useState<ResponseWithProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [myProvider, setMyProvider] = useState<Provider | null>(null);
  const [showResponseForm, setShowResponseForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [responseData, setResponseData] = useState({ message: '', price: '', estimated_time: '' });

  const fetchData = useCallback(async () => {
    const [reqRes, respRes] = await Promise.all([
      supabase
        .from('requests')
        .select('*, users!requests_user_id_fkey(full_name, avatar_url), categories(slug, name_uk, name_de, name_ru, name_en, name_tr, name_pl, name_ar, name_ro)')
        .eq('id', id)
        .single(),
      supabase
        .from('responses')
        .select('*, providers(*, users!providers_user_id_fkey(full_name, avatar_url))')
        .eq('request_id', id)
        .order('created_at', { ascending: false }),
    ]);
    if (reqRes.data) setRequest(reqRes.data as any);
    if (respRes.data) setResponses(respRes.data as any);
    setLoading(false);
  }, [id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Live responses subscription
  useEffect(() => {
    const channel = supabase
      .channel(`responses:${id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'responses', filter: `request_id=eq.${id}` },
        () => { fetchData(); }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [id, fetchData]);

  useEffect(() => {
    if (!user?.id) return;
    supabase
      .from('providers')
      .select('*')
      .eq('user_id', user.id)
      .single()
      .then(({ data }) => { if (data) setMyProvider(data as any); });
  }, [user]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }

  async function handleCancel() {
    Alert.alert(
      t('requests.cancelTitle') || 'Cancel Request',
      t('requests.cancelMessage') || 'Are you sure you want to cancel this request?',
      [
        { text: t('common.no') || 'No', style: 'cancel' },
        {
          text: t('common.yes') || 'Yes',
          style: 'destructive',
          onPress: async () => {
            await supabase.from('requests').update({ status: 'cancelled' }).eq('id', id);
            fetchData();
          },
        },
      ]
    );
  }

  async function handleComplete() {
    await supabase.from('requests').update({ status: 'completed' }).eq('id', id);
    fetchData();
  }

  async function handleReactivate() {
    Alert.alert(
      t('requests.reactivateTitle') || 'Reactivate Request',
      t('requests.reactivateMessage') || 'This request will be reopened and visible to providers again.',
      [
        { text: t('common.no') || 'No', style: 'cancel' },
        {
          text: t('common.yes') || 'Yes',
          onPress: async () => {
            await supabase.from('requests').update({ status: 'open' }).eq('id', id);
            fetchData();
          },
        },
      ]
    );
  }

  async function acceptResponse(responseId: string) {
    await supabase.from('responses').update({ is_accepted: true }).eq('id', responseId);
    await supabase.from('requests').update({ status: 'in_progress' }).eq('id', id);
    fetchData();
  }

  async function handleSubmitResponse() {
    if (!myProvider || !request) return;
    setSubmitting(true);
    try {
      // Check if already responded
      const { data: existing } = await supabase
        .from('responses')
        .select('id')
        .eq('request_id', request.id)
        .eq('provider_id', myProvider.id)
        .single();

      if (existing) {
        Alert.alert(t('common.error') || 'Error', t('requests.detail.alreadyResponded') || 'You have already responded');
        setSubmitting(false);
        return;
      }

      const { error } = await supabase
        .from('responses')
        .insert({
          request_id: request.id,
          provider_id: myProvider.id,
          message: responseData.message,
          price: responseData.price ? parseFloat(responseData.price) : null,
          estimated_time: responseData.estimated_time || null,
        });

      if (error) throw error;

      // Increment responses count
      await (supabase as any).rpc('increment_responses_count', { req_id: request.id });

      setShowResponseForm(false);
      setResponseData({ message: '', price: '', estimated_time: '' });
      Alert.alert(t('common.success') || 'Success', t('requests.detail.responseSent') || 'Your response has been sent');
      fetchData();
    } catch (error) {
      console.error('Error submitting response:', error);
      Alert.alert(t('common.error') || 'Error', t('requests.detail.responseError') || 'Failed to submit response');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <LoadingScreen />;
  if (!request) return null;

  const isOwner = user?.id === request.user_id;
  const hasResponded = responses.some((r) => r.providers?.id === myProvider?.id);
  const canRespond = myProvider && !isOwner && !hasResponded && request.status === 'open';
  const sc = statusColors[request.status] || statusColors.open;
  const sl = statusLabels[language]?.[request.status] || request.status;
  const categoryName = getCategoryName(request.categories, language);

  return (
    <KeyboardAvoidingView style={[styles.container, { backgroundColor: colors.background }]} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={90}>
      <Stack.Screen options={{
        headerShown: true,
        title: '',
        headerBackTitle: t('common.back') || 'Back',
        headerLeft: () => (
          <TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
        ),
      }} />
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
      >
        {/* Status + Urgent */}
        <View style={styles.statusRow}>
          <Badge label={sl} backgroundColor={sc.bg} color={sc.text} size="md" />
          {request.is_urgent && (
            <Badge label={t('requests.urgent') || 'Urgent'} icon="🔥" backgroundColor={colors.warningBg} color={colors.warning} size="md" style={{ marginLeft: 8 }} />
          )}
        </View>

        <Text style={[styles.title, { color: colors.text }]}>{request.title}</Text>

        {/* Meta */}
        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Ionicons name="folder-outline" size={16} color={colors.textSecondary} />
            <Text style={[styles.metaText, { color: colors.textSecondary }]}>{categoryName}</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="location-outline" size={16} color={colors.textSecondary} />
            <Text style={[styles.metaText, { color: colors.textSecondary }]}>{request.city}</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="time-outline" size={16} color={colors.textSecondary} />
            <Text style={[styles.metaText, { color: colors.textSecondary }]}>{formatRelativeTime(request.created_at, language)}</Text>
          </View>
        </View>

        {/* Budget + Deadline */}
        <Card style={styles.infoCard}>
          <View style={styles.infoRow}>
            <View style={styles.infoItem}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>{t('requests.budget') || 'Budget'}</Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>
                {request.budget_from && request.budget_to
                  ? `${request.budget_from}-${request.budget_to}€`
                  : request.budget_from
                    ? `${t('requests.budgetFromLabel') || 'from'} ${request.budget_from}€`
                    : t('requests.negotiable') || 'Negotiable'}
              </Text>
            </View>
            {request.deadline && (
              <View style={styles.infoItem}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>{t('requests.deadline') || 'Deadline'}</Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>{formatDate(request.deadline, language)}</Text>
              </View>
            )}
            <View style={styles.infoItem}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>{t('requests.responses') || 'Responses'}</Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>{request.responses_count}</Text>
            </View>
          </View>
        </Card>

        {/* Description */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('requests.description') || 'Description'}</Text>
          <Text style={[styles.description, { color: colors.textSecondary }]}>{request.description}</Text>
        </View>

        {/* Author */}
        <View style={[styles.authorRow, { backgroundColor: colors.borderLight }]}>
          <Avatar uri={request.users?.avatar_url} name={request.users?.full_name || 'User'} size={36} />
          <View style={{ marginLeft: 10 }}>
            <Text style={[styles.authorName, { color: colors.text }]}>{request.users?.full_name || 'User'}</Text>
            <Text style={[styles.authorLabel, { color: colors.textMuted }]}>{t('requests.postedBy') || 'Posted by'}</Text>
          </View>
        </View>

        {/* Responses */}
        {responses.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {t('requests.responses') || 'Responses'} ({responses.length})
            </Text>
            {responses.map((resp) => {
              const provName = resp.providers?.users?.full_name || 'Provider';
              return (
                <Card key={resp.id} style={styles.responseCard}>
                  <View style={styles.responseHeader}>
                    <Avatar uri={resp.providers?.users?.avatar_url} name={provName} size={36} />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={[styles.responseName, { color: colors.text }]}>{provName}</Text>
                      <Text style={[styles.responseTime, { color: colors.textMuted }]}>
                        {formatRelativeTime(resp.created_at, language)}
                      </Text>
                    </View>
                    {resp.price && (
                      <Text style={[styles.responsePrice, { color: colors.primary }]}>{resp.price}€</Text>
                    )}
                  </View>
                  <Text style={[styles.responseMessage, { color: colors.textSecondary }]}>{resp.message}</Text>
                  {resp.estimated_time && (
                    <Text style={[styles.responseEst, { color: colors.textMuted }]}>
                      {t('requests.estimatedTime') || 'Est.'}: {resp.estimated_time}
                    </Text>
                  )}
                  {isOwner && !resp.is_accepted && request.status === 'open' && (
                    <Button
                      title={t('requests.accept') || 'Accept'}
                      onPress={() => acceptResponse(resp.id)}
                      size="sm"
                      style={{ marginTop: 10 }}
                    />
                  )}
                  {resp.is_accepted && (
                    <Badge
                      label={t('requests.accepted') || 'Accepted'}
                      backgroundColor={colors.successBg}
                      color={colors.success}
                      style={{ marginTop: 8 }}
                    />
                  )}
                </Card>
              );
            })}
          </View>
        )}

        {/* Respond Form for Providers */}
        {canRespond && (
          <View style={styles.section}>
            {showResponseForm ? (
              <Card style={{ padding: 16 }}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('requests.detail.yourOffer') || 'Your Offer'}</Text>

                <Text style={[styles.inputLabel, { color: colors.text }]}>{t('requests.detail.messageLabel') || 'Message'}</Text>
                <TextInput
                  style={[styles.textInput, styles.textArea, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
                  value={responseData.message}
                  onChangeText={(text) => setResponseData({ ...responseData, message: text })}
                  placeholder={t('requests.detail.messagePlaceholder') || 'Describe how you can help'}
                  placeholderTextColor={colors.textMuted}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />

                <View style={styles.priceRow}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={[styles.inputLabel, { color: colors.text }]}>{t('requests.detail.price') || 'Price (€)'}</Text>
                    <TextInput
                      style={[styles.textInput, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
                      value={responseData.price}
                      onChangeText={(text) => setResponseData({ ...responseData, price: text })}
                      placeholder="100"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={{ flex: 1, marginLeft: 8 }}>
                    <Text style={[styles.inputLabel, { color: colors.text }]}>{t('requests.detail.estimatedTime') || 'Estimated time'}</Text>
                    <TextInput
                      style={[styles.textInput, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
                      value={responseData.estimated_time}
                      onChangeText={(text) => setResponseData({ ...responseData, estimated_time: text })}
                      placeholder={t('requests.detail.timePlaceholder') || 'e.g. 1-2 days'}
                      placeholderTextColor={colors.textMuted}
                    />
                  </View>
                </View>

                <View style={styles.formButtons}>
                  <Button
                    title={t('requests.detail.submitOffer') || 'Submit offer'}
                    onPress={handleSubmitResponse}
                    loading={submitting}
                    disabled={!responseData.message.trim()}
                    style={{ flex: 1, marginRight: 8 }}
                  />
                  <Button
                    title={t('common.cancel') || 'Cancel'}
                    onPress={() => setShowResponseForm(false)}
                    variant="outline"
                    style={{ flex: 1, marginLeft: 8 }}
                  />
                </View>
              </Card>
            ) : (
              <Button
                title={t('requests.detail.respondToRequest') || 'Respond to request'}
                onPress={() => setShowResponseForm(true)}
                fullWidth
              />
            )}
          </View>
        )}

        {/* Owner actions */}
        {isOwner && request.status === 'open' && (
          <View style={styles.actionRow}>
            <Button
              title={t('common.edit') || 'Edit'}
              onPress={() => router.push({ pathname: '/(tabs)/requests/edit', params: { id: request.id } })}
              variant="secondary"
              fullWidth
              icon={<Ionicons name="create-outline" size={16} color={colors.primary} />}
            />
            <View style={{ height: 8 }} />
            <Button title={t('requests.cancel') || 'Cancel'} onPress={handleCancel} variant="danger" fullWidth />
          </View>
        )}
        {isOwner && request.status === 'in_progress' && (
          <View style={styles.actionRow}>
            <Button title={t('requests.complete') || 'Mark Complete'} onPress={handleComplete} fullWidth />
          </View>
        )}
        {isOwner && (request.status === 'cancelled' || request.status === 'completed') && (
          <View style={styles.actionRow}>
            <Button title={t('requests.reactivate') || 'Reactivate'} onPress={handleReactivate} fullWidth />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  statusRow: { flexDirection: 'row', marginBottom: 12 },
  title: { fontSize: 22, fontWeight: '800', marginBottom: 10 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 16 },
  metaItem: { flexDirection: 'row', alignItems: 'center' },
  metaText: { fontSize: 13, marginLeft: 4 },
  infoCard: { marginBottom: 16 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-around' },
  infoItem: { alignItems: 'center' },
  infoLabel: { fontSize: 12, marginBottom: 4 },
  infoValue: { fontSize: 16, fontWeight: '700' },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 18, fontWeight: '700', marginBottom: 8 },
  description: { fontSize: 15, lineHeight: 22 },
  authorRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, borderRadius: borderRadius.lg, padding: 12 },
  authorName: { fontSize: 15, fontWeight: '600' },
  authorLabel: { fontSize: 12 },
  responseCard: { marginBottom: 10 },
  responseHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  responseName: { fontSize: 14, fontWeight: '600' },
  responseTime: { fontSize: 12 },
  responsePrice: { fontSize: 18, fontWeight: '800' },
  responseMessage: { fontSize: 14, lineHeight: 20 },
  responseEst: { fontSize: 13, marginTop: 4 },
  actionRow: { marginTop: 8 },
  inputLabel: { fontSize: 14, fontWeight: '600', marginBottom: 6, marginTop: 12 },
  textInput: {
    borderWidth: 1, borderRadius: borderRadius.lg,
    padding: 12, fontSize: 15,
  },
  textArea: { height: 100, textAlignVertical: 'top' },
  priceRow: { flexDirection: 'row', marginTop: 4 },
  formButtons: { flexDirection: 'row', marginTop: 16 },
});
