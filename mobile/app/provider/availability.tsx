import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, ActivityIndicator,
} from 'react-native';
import { Stack, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { colors as staticColors, borderRadius, shadows } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { TIME_SLOTS } from '@/lib/constants';
import { Button } from '@/components/ui/Button';

const DAYS_OF_WEEK = [
  { key: 'mon', en: 'Monday', uk: 'Понеділок', ru: 'Понедельник', de: 'Montag' },
  { key: 'tue', en: 'Tuesday', uk: 'Вівторок', ru: 'Вторник', de: 'Dienstag' },
  { key: 'wed', en: 'Wednesday', uk: 'Середа', ru: 'Среда', de: 'Mittwoch' },
  { key: 'thu', en: 'Thursday', uk: 'Четвер', ru: 'Четверг', de: 'Donnerstag' },
  { key: 'fri', en: 'Friday', uk: "П'ятниця", ru: 'Пятница', de: 'Freitag' },
  { key: 'sat', en: 'Saturday', uk: 'Субота', ru: 'Суббота', de: 'Samstag' },
  { key: 'sun', en: 'Sunday', uk: 'Неділя', ru: 'Воскресенье', de: 'Sonntag' },
];

type Schedule = Record<string, string[]>;

export default function AvailabilityScreen() {
  const { t, language } = useTranslation();
  const { user } = useAuth();
  const { colors } = useTheme();
  const [schedule, setSchedule] = useState<Schedule>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [providerId, setProviderId] = useState<string | null>(null);

  const fetchSchedule = useCallback(async () => {
    if (!user) return;
    // Get provider ID
    const { data: provider } = await supabase
      .from('providers')
      .select('id')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .single();

    if (!provider) { setLoading(false); return; }
    setProviderId(provider.id);

    // Load existing availability for the next 7 days to reconstruct weekly schedule
    const today = new Date();
    const dates = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      return d.toISOString().split('T')[0];
    });

    const { data: availability } = await supabase
      .from('provider_availability')
      .select('*')
      .eq('provider_id', provider.id)
      .in('date', dates);

    // Reconstruct schedule from availability records
    const newSchedule: Schedule = {};
    if (availability) {
      for (const record of availability) {
        const dayOfWeek = new Date(record.date).getDay();
        // Convert JS day (0=Sun) to our day keys
        const dayMap: Record<number, string> = { 0: 'sun', 1: 'mon', 2: 'tue', 3: 'wed', 4: 'thu', 5: 'fri', 6: 'sat' };
        const dayKey = dayMap[dayOfWeek];
        if (record.is_available && record.time_slots) {
          newSchedule[dayKey] = record.time_slots as string[];
        }
      }
    }
    setSchedule(newSchedule);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchSchedule(); }, [fetchSchedule]);

  function toggleSlot(day: string, slotKey: string) {
    setSchedule((prev) => {
      const daySlots = prev[day] || [];
      const newSlots = daySlots.includes(slotKey)
        ? daySlots.filter((s) => s !== slotKey)
        : [...daySlots, slotKey];
      return { ...prev, [day]: newSlots };
    });
  }

  function toggleDay(day: string) {
    setSchedule((prev) => {
      const daySlots = prev[day] || [];
      const allSlotKeys = TIME_SLOTS.map((s) => s.key);
      const allSelected = allSlotKeys.every((k) => daySlots.includes(k));
      return { ...prev, [day]: allSelected ? [] : [...allSlotKeys] };
    });
  }

  async function handleSave() {
    if (!providerId) return;
    setSaving(true);

    try {
      // Generate availability records for next 4 weeks
      const dayKeyToJsDay: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
      const records: any[] = [];
      const today = new Date();

      for (let i = 0; i < 28; i++) {
        const date = new Date(today);
        date.setDate(date.getDate() + i);
        const jsDay = date.getDay();
        const dayKey = Object.entries(dayKeyToJsDay).find(([, v]) => v === jsDay)?.[0];
        if (!dayKey) continue;

        const slots = schedule[dayKey] || [];
        records.push({
          provider_id: providerId,
          date: date.toISOString().split('T')[0],
          is_available: slots.length > 0,
          time_slots: slots.length > 0 ? slots : null,
        });
      }

      // Upsert availability records
      const { error } = await supabase
        .from('provider_availability')
        .upsert(records, { onConflict: 'provider_id,date' });

      if (error) throw error;

      Alert.alert(
        t('common.success') || 'Success',
        t('availability.saved') || 'Schedule saved successfully'
      );
    } catch (err: any) {
      Alert.alert(t('common.error') || 'Error', err.message || 'Failed to save');
    }
    setSaving(false);
  }

  const getDayName = (day: typeof DAYS_OF_WEEK[0]) => {
    return day[language as keyof typeof day] || day.en;
  };

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }]}>
        <Stack.Screen options={{ headerShown: true, title: t('availability.title') || 'Availability', headerLeft: () => (<TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>) }} />
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{
        headerShown: true,
        title: t('availability.title') || 'Availability',
        headerBackTitle: t('common.back') || 'Back',
        headerStyle: { backgroundColor: colors.surface },
        headerTitleStyle: { color: colors.text },
        headerLeft: () => (
          <TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
        ),
      }} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.infoCard, shadows.sm, { backgroundColor: colors.infoBg }]}>
          <Ionicons name="calendar" size={28} color={colors.primary} />
          <Text style={[styles.infoTitle, { color: colors.text }]}>{t('availability.subtitle') || 'Set your weekly schedule'}</Text>
          <Text style={[styles.infoText, { color: colors.textSecondary }]}>
            {t('availability.description') || 'Select available time slots for each day of the week.'}
          </Text>
        </View>

        {DAYS_OF_WEEK.map((day) => {
          const daySlots = schedule[day.key] || [];
          const hasSlots = daySlots.length > 0;

          return (
            <View key={day.key} style={[styles.dayCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              <TouchableOpacity style={styles.dayHeader} onPress={() => toggleDay(day.key)}>
                <View style={[styles.dayIndicator, hasSlots && styles.dayIndicatorActive]} />
                <Text style={[styles.dayName, { color: colors.text }]}>{getDayName(day)}</Text>
                <Text style={[styles.dayStatus, { color: colors.textMuted }]}>
                  {hasSlots
                    ? `${daySlots.length} ${t('availability.slots') || 'slots'}`
                    : (t('availability.off') || 'Day off')}
                </Text>
              </TouchableOpacity>

              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.slotsRow}>
                  {TIME_SLOTS.map((slot) => {
                    const active = daySlots.includes(slot.key);
                    return (
                      <TouchableOpacity
                        key={slot.key}
                        style={[
                          styles.slotChip,
                          { borderColor: active ? colors.primary : colors.border },
                          active && { backgroundColor: colors.primary },
                        ]}
                        onPress={() => toggleSlot(day.key, slot.key)}
                      >
                        <Text style={styles.slotIcon}>{slot.icon}</Text>
                        <Text style={[styles.slotText, { color: active ? '#fff' : colors.textSecondary }]}>
                          {slot.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          );
        })}

        <Button
          title={t('availability.save') || 'Save Schedule'}
          onPress={handleSave}
          loading={saving}
          fullWidth
          size="lg"
          style={{ marginTop: 16 }}
        />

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
  infoTitle: {
    fontSize: 18, fontWeight: '700',
    marginTop: 8, marginBottom: 4,
  },
  infoText: {
    fontSize: 14, textAlign: 'center', lineHeight: 20,
  },
  dayCard: {
    borderRadius: borderRadius.xl,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
  },
  dayHeader: {
    flexDirection: 'row', alignItems: 'center', marginBottom: 10,
  },
  dayIndicator: {
    width: 10, height: 10, borderRadius: 5,
    backgroundColor: staticColors.borderLight, marginRight: 10,
  },
  dayIndicatorActive: { backgroundColor: staticColors.success },
  dayName: { fontSize: 16, fontWeight: '700', flex: 1 },
  dayStatus: { fontSize: 12 },
  slotsRow: { flexDirection: 'row', gap: 8, paddingBottom: 2 },
  slotChip: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 8, paddingHorizontal: 12,
    borderRadius: borderRadius.lg,
    borderWidth: 1, gap: 5,
    minWidth: 98,
  },
  slotIcon: { fontSize: 14 },
  slotText: { fontSize: 12, fontWeight: '600' },
});
