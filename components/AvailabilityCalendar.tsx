'use client';

import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/lib/i18n';

interface DayAvailability {
  date: string;
  is_available: boolean;
  time_slots: { start: string; end: string }[];
  notes?: string;
}

interface AvailabilityCalendarProps {
  providerId: string;
  /** The provider's auth user_id — used to query provider_busy_slots (different from provider record id) */
  providerUserId?: string;
  isOwnProvider?: boolean;
  acceptsBookings?: boolean;
  instantBooking?: boolean;
  onBookDate?: (date: string, slots: { start: string; end: string }[]) => void;
}

export function AvailabilityCalendar({
  providerId,
  providerUserId,
  isOwnProvider = false,
  acceptsBookings = false,
  instantBooking = false,
  onBookDate,
}: AvailabilityCalendarProps) {
  const { t } = useTranslation();
  const supabase = createClient();

  const DAYS_OF_WEEK = [
    t('calendar.days.mon'), t('calendar.days.tue'), t('calendar.days.wed'),
    t('calendar.days.thu'), t('calendar.days.fri'), t('calendar.days.sat'), t('calendar.days.sun')
  ];
  const MONTHS = [
    t('calendar.months.jan'), t('calendar.months.feb'), t('calendar.months.mar'),
    t('calendar.months.apr'), t('calendar.months.may'), t('calendar.months.jun'),
    t('calendar.months.jul'), t('calendar.months.aug'), t('calendar.months.sep'),
    t('calendar.months.oct'), t('calendar.months.nov'), t('calendar.months.dec')
  ];
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [availability, setAvailability] = useState<Map<string, DayAvailability>>(new Map());
  const [busyDates, setBusyDates] = useState<Set<string>>(new Set());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    loadAvailability();
  }, [currentMonth, providerId]);

  const loadAvailability = async () => {
    setIsLoading(true);

    const startOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const endOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
    const startStr = startOfMonth.toISOString().split('T')[0];
    const endStr = endOfMonth.toISOString().split('T')[0];

    const [availRes, busyRes] = await Promise.all([
      (supabase as any)
        .from('provider_availability')
        .select('date, is_available, time_slots, notes')
        .eq('provider_id', providerId)
        .gte('date', startStr)
        .lte('date', endStr),
      // Fetch Google Calendar busy slots — keyed by the provider's auth user_id
      providerUserId
        ? (supabase as any)
            .from('provider_busy_slots')
            .select('start_at, end_at')
            .eq('user_id', providerUserId)
            .gte('start_at', startOfMonth.toISOString())
            .lte('start_at', endOfMonth.toISOString())
        : Promise.resolve({ data: null }),
    ]);

    if (availRes.data) {
      const map = new Map<string, DayAvailability>();
      (availRes.data as any[]).forEach((item: any) => {
        map.set(item.date, item as DayAvailability);
      });
      setAvailability(map);
    }

    // Mark dates with Google Calendar busy slots
    if (busyRes.data && (busyRes.data as any[]).length > 0) {
      const dates = new Set<string>();
      (busyRes.data as any[]).forEach((slot: any) => {
        const dateStr = new Date(slot.start_at).toISOString().split('T')[0];
        dates.add(dateStr);
      });
      setBusyDates(dates);
    } else {
      setBusyDates(new Set());
    }

    setIsLoading(false);
  };

  const toggleDayAvailability = async (dateStr: string) => {
    if (!isOwnProvider) return;

    setIsSaving(true);
    const current = availability.get(dateStr);
    const newAvailable = !current?.is_available;

    const { error } = await (supabase as any)
      .from('provider_availability')
      .upsert({
        provider_id: providerId,
        date: dateStr,
        is_available: newAvailable,
        time_slots: current?.time_slots || [],
        notes: current?.notes || null,
      }, {
        onConflict: 'provider_id,date'
      });

    if (error) {
      console.error('Error updating availability:', error);
    } else {
      const updated = new Map(availability);
      updated.set(dateStr, {
        date: dateStr,
        is_available: newAvailable,
        time_slots: current?.time_slots || [],
        notes: current?.notes,
      });
      setAvailability(updated);
    }

    setIsSaving(false);
  };

  const getDaysInMonth = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const days: (Date | null)[] = [];

    // Add empty slots for days before the first day of month
    let startDayOfWeek = firstDay.getDay();
    // Convert Sunday (0) to 7 for European week start
    startDayOfWeek = startDayOfWeek === 0 ? 7 : startDayOfWeek;

    for (let i = 1; i < startDayOfWeek; i++) {
      days.push(null);
    }

    // Add all days of the month
    for (let i = 1; i <= lastDay.getDate(); i++) {
      days.push(new Date(year, month, i));
    }

    return days;
  };

  const formatDateKey = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const isToday = (date: Date) => {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  const isPast = (date: Date) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return date < today;
  };

  const navigateMonth = (direction: number) => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + direction, 1));
  };

  const days = getDaysInMonth();

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-gray-900">
            {isOwnProvider ? t('calendar.myCalendar') : t('calendar.availability')}
          </h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigateMonth(-1)}
              className="p-1.5 hover:bg-[#f3f4f6] rounded-lg transition-colors text-gray-500 hover:text-gray-900"
              aria-label="Previous month"
            >
              <ChevronLeft size={20} />
            </button>
            <span className="text-sm font-medium min-w-[140px] text-center text-gray-900">
              {MONTHS[currentMonth.getMonth()]} {currentMonth.getFullYear()}
            </span>
            <button
              onClick={() => navigateMonth(1)}
              className="p-1.5 hover:bg-[#f3f4f6] rounded-lg transition-colors text-gray-500 hover:text-gray-900"
              aria-label="Next month"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {/* Legend */}
        <div className="flex items-center gap-3 mb-4 text-xs text-gray-500 flex-wrap">
          <div className="flex items-center gap-1">
            <div className="w-4 h-4 rounded bg-emerald-500/10 border border-emerald-500/30"></div>
            <span>{t('calendar.available')}</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-4 h-4 rounded bg-red-500/10 border border-red-500/30"></div>
            <span>{t('calendar.busy')}</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-4 h-4 rounded bg-[#f3f4f6] border border-gray-200"></div>
            <span>{t('calendar.notSpecified')}</span>
          </div>
          {busyDates.size > 0 && (
            <div className="flex items-center gap-1">
              <div className="relative w-4 h-4 rounded bg-[#f3f4f6] border border-gray-200">
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-orange-400 border border-white" />
              </div>
              <span>{t('calendar.googleBusy')}</span>
            </div>
          )}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-1" aria-label="Availability calendar">
          {/* Day headers */}
          {DAYS_OF_WEEK.map((day) => (
            <div key={day} className="text-center text-xs font-medium text-gray-500 py-2">
              {day}
            </div>
          ))}

          {/* Days */}
          {days.map((date, index) => {
            if (!date) {
              return <div key={`empty-${index}`} className="aspect-square"></div>;
            }

            const dateKey = formatDateKey(date);
            const dayAvailability = availability.get(dateKey);
            const past = isPast(date);
            const today = isToday(date);
            const hasGoogleBusy = busyDates.has(dateKey);

            let bgColor = 'bg-[#f3f4f6] hover:bg-[#f3f4f6]/80 border-gray-200';
            if (dayAvailability?.is_available === true) {
              bgColor = 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/30';
            } else if (dayAvailability?.is_available === false) {
              bgColor = 'bg-red-500/10 hover:bg-red-500/20 border-red-500/30';
            }

            if (past) {
              bgColor = 'bg-white text-gray-600 cursor-not-allowed border-gray-100';
            }

            return (
              <button
                key={dateKey}
                onClick={() => {
                  if (past) return;
                  if (isOwnProvider) {
                    toggleDayAvailability(dateKey);
                  } else if (dayAvailability?.is_available !== false) {
                    setSelectedDate(selectedDate === dateKey ? null : dateKey);
                  }
                }}
                disabled={past || (isOwnProvider ? isSaving : false)}
                className={`
                  relative aspect-square rounded-lg border text-sm font-medium
                  flex items-center justify-center transition-all
                  ${bgColor}
                  ${today ? 'ring-2 ring-[#6c8aff]' : ''}
                  ${selectedDate === dateKey ? 'ring-2 ring-[#6c8aff] ring-offset-1' : ''}
                  ${isOwnProvider && !past ? 'cursor-pointer' : ''}
                `}
              >
                {date.getDate()}
                {hasGoogleBusy && !past && (
                  <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-orange-400" />
                )}
              </button>
            );
          })}
        </div>

        {/* Time slots for selected day */}
        {selectedDate && !isOwnProvider && (
          <div className="mt-4 p-4 border border-gray-200 rounded-xl bg-gray-50">
            <h4 className="text-sm font-medium text-gray-900 mb-2">
              {t('calendar.timeSlotsFor')} {selectedDate}
            </h4>
            {(() => {
              const dayData = availability.get(selectedDate);
              const slots = dayData?.time_slots || [];
              const isGoogleBusy = busyDates.has(selectedDate);
              return (
                <>
                  {isGoogleBusy && (
                    <p className="text-xs text-orange-500 mb-2">
                      🗓 {t('calendar.googleBusy')}
                    </p>
                  )}
                  {slots.length === 0 ? (
                    <p className="text-sm text-gray-500">{t('calendar.anyTimeAvailable')}</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {slots.map((slot, idx) => (
                        <span key={idx} className="px-3 py-1.5 text-sm bg-white/72 backdrop-blur-md border border-white/60 rounded-lg text-gray-700">
                          {slot.start} — {slot.end}
                        </span>
                      ))}
                    </div>
                  )}
                  {acceptsBookings && onBookDate && (
                    <Button
                      onClick={() => onBookDate(selectedDate, slots)}
                      className="mt-3 w-full bg-[#6c8aff] hover:bg-[#5b7eff] rounded-xl text-sm"
                      size="sm"
                    >
                      {instantBooking ? `⚡ ${t('calendar.bookInstant')}` : t('calendar.bookThisDate')}
                    </Button>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {/* Edit instructions */}
        {isOwnProvider && (
          <p className="text-xs text-gray-500 mt-4 text-center">
            {t('calendar.clickToToggle')}
          </p>
        )}

        {/* Booking prompt for clients */}
        {!isOwnProvider && acceptsBookings && !selectedDate && (
          <p className="text-xs text-gray-500 mt-3 text-center">
            {t('calendar.selectDateToBook')}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
