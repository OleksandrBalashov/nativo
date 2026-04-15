import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { borderRadius, shadows } from '@/lib/theme';
import { formatDate, bookingStatusColors } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme-context';
import { Avatar } from '../ui/Avatar';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface BookingCardProps {
  booking: any;
  isProvider?: boolean;
  onConfirm?: () => void;
  onCancel?: () => void;
  onComplete?: () => void;
}

export function BookingCard({ booking, isProvider, onConfirm, onCancel, onComplete }: BookingCardProps) {
  const { language, t } = useTranslation();
  const { colors } = useTheme();
  const sc = bookingStatusColors[booking.status] || bookingStatusColors.pending;
  const statusLabels: Record<string, string> = {
    pending: t('bookings.status.pending') || 'Pending',
    confirmed: t('bookings.status.confirmed') || 'Confirmed',
    completed: t('bookings.status.completed') || 'Completed',
    cancelled: t('bookings.status.cancelled') || 'Cancelled',
  };

  const otherUser = isProvider ? booking.users : booking.providers?.users;
  const otherName = otherUser?.full_name || 'User';

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Avatar uri={otherUser?.avatar_url} name={otherName} size={40} />
        <View style={styles.headerInfo}>
          <Text style={[styles.name, { color: colors.text }]}>{otherName}</Text>
          <Badge label={statusLabels[booking.status] || booking.status} backgroundColor={sc.bg} color={sc.text} size="sm" />
        </View>
      </View>

      <View style={styles.detail}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>{t('bookings.date') || 'Date'}</Text>
        <Text style={[styles.value, { color: colors.text }]}>{formatDate(booking.booking_date, language)}</Text>
      </View>
      {booking.time_slot && (
        <View style={styles.detail}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>{t('bookings.timeSlot') || 'Time'}</Text>
          <Text style={[styles.value, { color: colors.text }]}>{booking.time_slot}</Text>
        </View>
      )}
      {booking.service_description && (
        <View style={styles.detail}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>{t('bookings.service') || 'Service'}</Text>
          <Text style={[styles.value, { color: colors.text }]}>{booking.service_description}</Text>
        </View>
      )}
      {booking.total_price && (
        <View style={styles.detail}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>{t('bookings.price') || 'Price'}</Text>
          <Text style={[styles.value, { color: colors.primary, fontWeight: '700' }]}>{booking.total_price}€</Text>
        </View>
      )}

      {/* Actions */}
      {booking.status === 'pending' && isProvider && (
        <View style={[styles.actions, { borderTopColor: colors.borderLight }]}>
          <Button title={t('bookings.confirm') || 'Confirm'} onPress={onConfirm!} size="sm" style={{ flex: 1 }} />
          <Button title={t('bookings.cancel') || 'Cancel'} onPress={onCancel!} variant="outline" size="sm" style={{ flex: 1, marginLeft: 8 }} />
        </View>
      )}
      {booking.status === 'pending' && !isProvider && onCancel && (
        <View style={[styles.actions, { borderTopColor: colors.borderLight }]}>
          <Button title={t('bookings.cancel') || 'Cancel'} onPress={onCancel} variant="outline" size="sm" fullWidth />
        </View>
      )}
      {booking.status === 'confirmed' && isProvider && onComplete && (
        <View style={[styles.actions, { borderTopColor: colors.borderLight }]}>
          <Button title={t('bookings.complete') || 'Complete'} onPress={onComplete} size="sm" fullWidth />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 12, minHeight: 176 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  headerInfo: { flex: 1, marginLeft: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { fontSize: 16, fontWeight: '600' },
  detail: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  label: { fontSize: 14 },
  value: { fontSize: 14, fontWeight: '500' },
  actions: { flexDirection: 'row', marginTop: 12, paddingTop: 12, borderTopWidth: 1 },
});
