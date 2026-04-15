'use client';

import { useState } from 'react';
import { X, CheckCircle } from 'lucide-react';
import { AvailabilityCalendar } from '@/components/AvailabilityCalendar';
import { BookingForm } from '@/components/BookingForm';
import { useTranslation } from '@/lib/i18n';

interface BookingCalendarSectionProps {
  providerId: string;
  providerUserId?: string;
  providerName: string;
  isOwnProvider?: boolean;
  acceptsBookings?: boolean;
  instantBooking?: boolean;
}

export function BookingCalendarSection({
  providerId,
  providerUserId,
  providerName,
  isOwnProvider = false,
  acceptsBookings = false,
  instantBooking = false,
}: BookingCalendarSectionProps) {
  const { t } = useTranslation();
  const [bookingDate, setBookingDate] = useState<string | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState(false);

  const handleBookDate = (date: string) => {
    setBookingDate(date);
    setBookingSuccess(false);
  };

  const handleBookingSuccess = () => {
    setBookingSuccess(true);
    setBookingDate(null);
  };

  const handleCancel = () => {
    setBookingDate(null);
  };

  return (
    <div className="space-y-3">
      <AvailabilityCalendar
        providerId={providerId}
        providerUserId={providerUserId}
        isOwnProvider={isOwnProvider}
        acceptsBookings={acceptsBookings}
        instantBooking={instantBooking}
        onBookDate={handleBookDate}
      />

      {/* Booking success message */}
      {bookingSuccess && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl">
          <div className="flex items-center gap-2 text-emerald-600">
            <CheckCircle size={18} />
            <span className="font-medium text-sm">{t('calendar.bookingSuccess')}</span>
          </div>
          <p className="text-sm text-emerald-600/80 mt-1">{t('calendar.bookingSuccessMsg')}</p>
        </div>
      )}

      {/* Booking form slide-in */}
      {bookingDate && (
        <div className="border border-[#6c8aff]/25 rounded-2xl bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 pt-4 pb-0">
            <p className="text-sm font-semibold text-[#6c8aff]">
              📅 {bookingDate}
            </p>
            <button
              onClick={handleCancel}
              className="p-1 rounded-lg hover:bg-[#f3f4f6] transition-colors text-gray-400 hover:text-gray-600"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
          <div className="p-5 pt-3">
            <BookingForm
              providerId={providerId}
              providerName={providerName}
              instantBooking={instantBooking}
              initialDate={bookingDate}
              onSuccess={handleBookingSuccess}
              onCancel={handleCancel}
            />
          </div>
        </div>
      )}
    </div>
  );
}
