import React, { useEffect, useState, useCallback } from 'react';
import {
  View, FlatList, StyleSheet, RefreshControl, Text,
  TouchableOpacity, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { EmptyState } from '@/components/layout/EmptyState';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import { ConversationCard } from '@/components/cards/ConversationCard';
import type { Conversation, User } from '@/lib/types';

type ConversationWithUser = Conversation & {
  otherUser?: User;
  unreadCount: number;
};

export default function ConversationsScreen() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { colors } = useTheme();
  const [allConversations, setAllConversations] = useState<ConversationWithUser[]>([]);
  const [tab, setTab] = useState<'active' | 'archived'>('active');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchConversations = useCallback(async () => {
    if (!user) return;

    const { data } = await supabase
      .from('conversations')
      .select('*')
      .or(`participant_1.eq.${user.id},participant_2.eq.${user.id}`)
      .order('last_message_at', { ascending: false });

    if (data) {
      const otherIds = data.map((c) =>
        c.participant_1 === user.id ? c.participant_2 : c.participant_1
      );
      const uniqueIds = [...new Set(otherIds)];

      const { data: users } = await supabase
        .from('users')
        .select('id, full_name, avatar_url, last_seen')
        .in('id', uniqueIds);

      const userMap = new Map<string, User>();
      users?.forEach((u) => userMap.set(u.id, u as User));

      const enriched: ConversationWithUser[] = data.map((c) => {
        const otherId = c.participant_1 === user.id ? c.participant_2 : c.participant_1;
        const unreadCount = c.participant_1 === user.id ? c.unread_count_1 : c.unread_count_2;
        return {
          ...c,
          otherUser: userMap.get(otherId) as User | undefined,
          unreadCount,
        };
      });

      setAllConversations(enriched);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchConversations(); }, [fetchConversations]);

  useEffect(() => {
    const interval = setInterval(fetchConversations, 15000);
    return () => clearInterval(interval);
  }, [fetchConversations]);

  async function onRefresh() {
    setRefreshing(true);
    await fetchConversations();
    setRefreshing(false);
  }

  async function toggleArchive(conversation: ConversationWithUser) {
    if (!user) return;
    const isParticipant1 = conversation.participant_1 === user.id;
    const archiveField = isParticipant1 ? 'archived_by_1' : 'archived_by_2';
    const isCurrentlyArchived = isParticipant1 ? conversation.archived_by_1 : conversation.archived_by_2;

    await supabase
      .from('conversations')
      .update({ [archiveField]: !isCurrentlyArchived })
      .eq('id', conversation.id);

    // Update local state
    setAllConversations((prev) =>
      prev.map((c) =>
        c.id === conversation.id ? { ...c, [archiveField]: !isCurrentlyArchived } : c
      )
    );
  }

  function confirmArchive(conversation: ConversationWithUser) {
    const isParticipant1 = conversation.participant_1 === user?.id;
    const isArchived = isParticipant1 ? conversation.archived_by_1 : conversation.archived_by_2;
    const name = conversation.otherUser?.full_name || 'User';

    if (isArchived) {
      toggleArchive(conversation);
    } else {
      Alert.alert(
        t('messages.archiveTitle') || 'Archive chat',
        (t('messages.archiveMessage') || 'Archive chat with {name}?').replace('{name}', name),
        [
          { text: t('common.cancel') || 'Cancel', style: 'cancel' },
          { text: t('messages.archive') || 'Archive', onPress: () => toggleArchive(conversation) },
        ]
      );
    }
  }

  // Filter conversations based on active tab
  const conversations = allConversations.filter((c) => {
    const isParticipant1 = c.participant_1 === user?.id;
    const isArchived = isParticipant1 ? c.archived_by_1 : c.archived_by_2;
    return tab === 'archived' ? isArchived : !isArchived;
  });

  const archivedCount = allConversations.filter((c) => {
    const isParticipant1 = c.participant_1 === user?.id;
    return isParticipant1 ? c.archived_by_1 : c.archived_by_2;
  }).length;

  if (loading) return <LoadingScreen />;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>{t('messages.title') || 'Messages'}</Text>
      </View>

      {/* Tabs: Active / Archived */}
      {archivedCount > 0 && (
        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tab, { backgroundColor: tab === 'active' ? colors.primary : colors.borderLight }]}
            onPress={() => setTab('active')}
          >
            <Text style={[styles.tabText, { color: tab === 'active' ? '#fff' : colors.textSecondary }]}>
              {t('messages.activeChats') || 'Active'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, { backgroundColor: tab === 'archived' ? colors.primary : colors.borderLight }]}
            onPress={() => setTab('archived')}
          >
            <Text style={[styles.tabText, { color: tab === 'archived' ? '#fff' : colors.textSecondary }]}>
              {t('messages.archivedChats') || 'Archived'} ({archivedCount})
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <FlatList
        data={conversations}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        ListEmptyComponent={
          <EmptyState
            emoji={tab === 'archived' ? '📦' : '💬'}
            title={tab === 'archived'
              ? (t('messages.noArchivedChats') || 'No archived chats')
              : (t('messages.empty') || 'No conversations')}
            subtitle={tab === 'archived'
              ? (t('messages.noArchivedChatsSubtitle') || 'Archived chats will appear here')
              : (t('messages.emptySubtitle') || 'Start a conversation from a provider page')}
          />
        }
        renderItem={({ item }) => {
          const isParticipant1 = item.participant_1 === user?.id;
          const isArchived = isParticipant1 ? item.archived_by_1 : item.archived_by_2;

          return (
            <View style={styles.cardRow}>
              <View style={{ flex: 1 }}>
                <ConversationCard
                  conversation={item}
                  otherUser={item.otherUser}
                  unreadCount={item.unreadCount}
                  onPress={() => router.push(`/(tabs)/messages/${item.id}`)}
                />
              </View>
              <TouchableOpacity
                style={styles.archiveBtn}
                onPress={() => confirmArchive(item)}
              >
                <Ionicons
                  name={isArchived ? 'arrow-undo-outline' : 'archive-outline'}
                  size={20}
                  color={isArchived ? colors.primary : colors.textMuted}
                />
              </TouchableOpacity>
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { paddingHorizontal: 16, paddingVertical: 12 },
  title: { fontSize: 24, fontWeight: '800' },
  tabRow: { flexDirection: 'row', paddingHorizontal: 16, marginBottom: 8 },
  tab: {
    flex: 1, paddingVertical: 10, borderRadius: borderRadius.lg,
    alignItems: 'center', marginRight: 8,
  },
  tabText: { fontSize: 15, fontWeight: '600' },
  list: { paddingHorizontal: 16, flexGrow: 1 },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  archiveBtn: {
    padding: 10,
    marginLeft: 4,
  },
});
