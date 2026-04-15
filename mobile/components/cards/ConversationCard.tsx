import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { borderRadius } from '@/lib/theme';
import { formatRelativeTime, truncate } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme-context';
import { Avatar } from '../ui/Avatar';
import type { Conversation, User } from '@/lib/types';

interface ConversationCardProps {
  conversation: Conversation;
  otherUser?: User;
  unreadCount: number;
  onPress: () => void;
}

export function ConversationCard({ conversation, otherUser, unreadCount, onPress }: ConversationCardProps) {
  const { language } = useTranslation();
  const { colors } = useTheme();
  const name = otherUser?.full_name || 'User';
  const hasUnread = unreadCount > 0;

  return (
    <TouchableOpacity
      style={[styles.card, { borderBottomColor: colors.borderLight }, hasUnread && styles.unread]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Avatar uri={otherUser?.avatar_url} name={name} size={48} />
      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text style={[styles.name, { color: colors.text }, hasUnread && styles.nameBold]} numberOfLines={1}>
            {name}
          </Text>
          <Text style={[styles.time, { color: colors.textMuted }]}>
            {formatRelativeTime(conversation.last_message_at, language)}
          </Text>
        </View>
        <View style={styles.bottomRow}>
          <Text
            style={[styles.lastMessage, { color: colors.textSecondary }, hasUnread && { color: colors.text, fontWeight: '600' }]}
            numberOfLines={1}
          >
            {conversation.last_message || '...'}
          </Text>
          {hasUnread && (
            <View style={[styles.badge, { backgroundColor: colors.primary }]}>
              <Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 4,
    minHeight: 74,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  unread: {
    backgroundColor: 'rgba(0, 87, 183, 0.04)',
  },
  content: {
    flex: 1,
    marginLeft: 12,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  name: {
    fontSize: 16,
    fontWeight: '500',
    flex: 1,
    marginRight: 8,
  },
  nameBold: {
    fontWeight: '700',
  },
  time: {
    fontSize: 12,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  lastMessage: {
    fontSize: 14,
    flex: 1,
    marginRight: 8,
  },
  badge: {
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  badgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
});
