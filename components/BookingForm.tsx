'use client';

import { useState } from 'react';
import { Zap } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/lib/i18n';

interface BookingFormProps {
  providerId: string;
  providerName: string;
  instantBooking?: boolean;
  initialDate?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

const TIME_SLOT_KEYS = [
  { value: 'morning', labelKey: 'bookings.form.timeSlots.morning' },
  { value: 'afternoon', labelKey: 'bookings.form.timeSlots.afternoon' },
  { value: 'evening', labelKey: 'bookings.form.timeSlots.evening' },
  { value: 'flexible', labelKey: 'bookings.form.timeSlots.flexible' },
] as const;

export function BookingForm({ providerId, providerName, instantBooking, initialDate, onSuccess, onCancel }: BookingFormProps) {
  const { t } = useTranslation();
  const supabase = createClient();
  const [selectedDate, setSelectedDate] = useState(initialDate || '');
  const [selectedTime, setSelectedTime] = useState('flexible');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Get min date (tomorrow)
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const minDate = tomorrow.toISOString().split('T')[0];

  // Get max date (3 months from now)
  const maxDate = new Date();
  maxDate.setMonth(maxDate.getMonth() + 3);
  const maxDateStr = maxDate.toISOString().split('T')[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!selectedDate) {
      setError(t('bookings.form.dateRequired'));
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider_id: providerId,
          booking_date: selectedDate,
          time_slot: selectedTime,
          service_description: description || null,
          notes: notes || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || t('bookings.form.bookingError'));
      }

      if (onSuccess) {
        onSuccess();
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-1">
          {t('bookings.form.title')}
        </h3>
        <p className="text-sm text-gray-500">
          {t('bookings.form.provider', { name: providerName })}
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-500/10 text-red-400 rounded-2xl text-sm border border-red-500/15">
          {error}
        </div>
      )}

      {instantBooking && (
        <div className="flex items-center gap-2 p-3 bg-emerald-500/10 border border-emerald-500/15 rounded-xl text-sm text-emerald-600">
          <Zap size={16} />
          <span>{t('bookings.form.instantBookingNote')}</span>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-900 mb-1">
          {t('bookings.form.dateLabel')} *
        </label>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          min={minDate}
          max={maxDateStr}
          className="w-full px-3 py-2 border border-gray-200 bg-[#f3f4f6] text-gray-900 rounded-2xl focus:ring-2 focus:ring-[#6c8aff] focus:border-[#6c8aff] transition-all duration-300"
          required
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-900 mb-1">
          {t('bookings.form.timeLabel')}
        </label>
        <div className="grid grid-cols-2 gap-2">
          {TIME_SLOT_KEYS.map((slot) => (
            <button
              key={slot.value}
              type="button"
              onClick={() => setSelectedTime(slot.value)}
              className={`px-3 py-2 text-sm rounded-2xl border transition-colors duration-300 ${
                selectedTime === slot.value
                  ? 'bg-[#6c8aff] text-white border-[#6c8aff]'
                  : 'bg-white text-gray-900 border-gray-200 hover:bg-[#f3f4f6] hover:border-gray-300'
              }`}
            >
              {t(slot.labelKey)}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-900 mb-1">
          {t('bookings.form.descriptionLabel')}
        </label>
        <Textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t('bookings.form.descriptionPlaceholder')}
          rows={3}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-900 mb-1">
          {t('bookings.form.notesLabel')}
        </label>
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t('bookings.form.notesPlaceholder')}
          rows={2}
        />
      </div>

      <div className="flex gap-3 pt-2">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            className="flex-1 border-gray-200 text-gray-500 hover:border-gray-300 rounded-2xl"
          >
            {t('bookings.form.cancel')}
          </Button>
        )}
        <Button
          type="submit"
          disabled={isLoading || !selectedDate}
          className="flex-1 bg-[#6c8aff] hover:bg-[#5b7eff] rounded-2xl"
        >
          {isLoading ? t('bookings.form.processing') : (instantBooking ? t('bookings.form.instantSubmit') : t('bookings.form.submit'))}
        </Button>
      </div>

      <p className="text-xs text-gray-500 text-center">
        {t('bookings.form.confirmationNote')}
      </p>
    </form>
  );
}
