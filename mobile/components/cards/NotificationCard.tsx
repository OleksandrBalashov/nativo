import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { borderRadius } from '@/lib/theme';
import { formatRelativeTime } from '@/lib/utils';
import { NOTIFICATION_TYPES } from '@/lib/constants';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme-context';
import type { Notification } from '@/lib/types';

interface NotificationCardProps {
  notification: Notification;
  onPress: () => void;
}

export function NotificationCard({ notification, onPress }: NotificationCardProps) {
  const { language } = useTranslation();
  const { colors } = useTheme();
  const typeConfig = NOTIFICATION_TYPES[notification.type] || NOTIFICATION_TYPES.system;

  return (
    <TouchableOpacity
      style={[styles.card, { borderBottomColor: colors.borderLight }, !notification.is_read && styles.unread]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {!notification.is_read && <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />}
      <View style={[styles.iconContainer, { backgroundColor: typeConfig.color + '20' }]}>
        <Text style={styles.icon}>{typeConfig.icon}</Text>
      </View>
      <View style={styles.content}>
        <Text style={[styles.title, { color: colors.text }, !notification.is_read && styles.titleBold]} numberOfLines={1}>
          {notification.title}
        </Text>
        <Text style={[styles.message, { color: colors.textSecondary }]} numberOfLines={2}>
          {notification.message}
        </Text>
        <Text style={[styles.time, { color: colors.textMuted }]}>
          {formatRelativeTime(notification.created_at, language)}
        </Text>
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
    minHeight: 88,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  unread: {
    backgroundColor: 'rgba(0, 87, 183, 0.04)',
  },
  unreadDot: {
    position: 'absolute',
    left: 0,
    top: 12,
    width: 4,
    height: '80%',
    borderRadius: 2,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  icon: {
    fontSize: 20,
  },
  content: {
    flex: 1,
    marginLeft: 12,
  },
  title: {
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 2,
  },
  titleBold: {
    fontWeight: '700',
  },
  message: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 4,
  },
  time: {
    fontSize: 12,
  },
});
