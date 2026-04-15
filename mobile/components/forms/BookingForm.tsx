import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Alert, Platform,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { colors, borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { TIME_SLOTS } from '@/lib/constants';
import { Textarea } from '../ui/Textarea';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';

interface BookingFormProps {
  providerId: string;
  onSuccess: () => void;
}

export function BookingForm({ providerId, onSuccess }: BookingFormProps) {
  const { colors: themeColors } = useTheme();
  const { user } = useAuth();
  const { t } = useTranslation();
  const [date, setDate] = useState<Date | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [timeSlot, setTimeSlot] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    if (!user || !date || !timeSlot) {
      Alert.alert('Error', t('bookings.fillRequired') || 'Please select date and time');
      return;
    }

    setLoading(true);
    const { error } = await supabase.from('bookings').insert({
      provider_id: providerId,
      user_id: user.id,
      booking_date: date.toISOString().split('T')[0],
      time_slot: timeSlot,
      service_description: description.trim() || null,
      notes: notes.trim() || null,
    });

    if (error) {
      Alert.alert('Error', error.message);
    } else {
      Alert.alert(
        t('bookings.success') || 'Booked!',
        t('bookings.created') || 'Your booking has been created',
        [{ text: 'OK', onPress: onSuccess }]
      );
    }
    setLoading(false);
  }

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: themeColors.text }]}>{t('bookings.newBooking') || 'Book Appointment'}</Text>

      {/* Date */}
      <TouchableOpacity
        style={[styles.dateBtn, { borderColor: themeColors.border, backgroundColor: themeColors.surface }]}
        onPress={() => setShowPicker(true)}
      >
        <Ionicons name="calendar-outline" size={20} color={colors.primary} />
        <Text style={[styles.dateBtnText, { color: themeColors.textSecondary }]}>
          {date ? date.toLocaleDateString() : (t('bookings.selectDate') || 'Select date')}
        </Text>
      </TouchableOpacity>
      {showPicker && (
        <DateTimePicker
          value={date || tomorrow}
          mode="date"
          minimumDate={tomorrow}
          onChange={(_, selectedDate) => {
            setShowPicker(false);
            if (selectedDate) setDate(selectedDate);
          }}
        />
      )}

      {/* Time slots */}
      <Text style={[styles.label, { color: themeColors.text }]}>{t('bookings.timeSlot') || 'Time Slot'}</Text>
      <View style={styles.slotRow}>
        {TIME_SLOTS.map((slot) => (
          <TouchableOpacity
            key={slot.key}
            style={[
              styles.slot,
              { borderColor: themeColors.border, backgroundColor: themeColors.surface },
              timeSlot === slot.key && styles.slotActive,
            ]}
            onPress={() => setTimeSlot(slot.key)}
          >
            <Text style={styles.slotIcon}>{slot.icon}</Text>
            <Text style={[styles.slotText, { color: themeColors.text }, timeSlot === slot.key && styles.slotTextActive]}>
              {slot.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Textarea
        label={t('bookings.description') || 'Service description'}
        placeholder={t('bookings.descriptionPlaceholder') || 'What service do you need?'}
        value={description}
        onChangeText={setDescription}
        maxLength={500}
      />

      <Input
        label={t('bookings.notes') || 'Notes (address, details)'}
        placeholder={t('bookings.notesPlaceholder') || 'Additional info...'}
        value={notes}
        onChangeText={setNotes}
      />

      <Button
        title={t('bookings.submit') || 'Book Now'}
        onPress={handleSubmit}
        loading={loading}
        fullWidth
        size="lg"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  title: { fontSize: 20, fontWeight: '800', marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  dateBtn: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderRadius: borderRadius.lg,
    padding: 13, marginBottom: 16,
  },
  dateBtnText: { fontSize: 16, marginLeft: 8 },
  slotRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  slot: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: borderRadius.lg, borderWidth: 1,
  },
  slotActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  slotIcon: { fontSize: 16, marginRight: 6 },
  slotText: { fontSize: 14, fontWeight: '500' },
  slotTextActive: { color: '#fff' },
});
