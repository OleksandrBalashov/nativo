'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { useTranslation } from '@/lib/i18n';
import { BookingListSkeleton } from '@/components/ui/skeleton';
import { Calendar, Clock, FileText, MessageCircle, ArrowLeft } from 'lucide-react';

interface Booking {
  id: string;
  provider_id: string;
  user_id: string;
  booking_date: string;
  time_slot: string;
  service_description: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
  notes: string;
  created_at: string;
  provider?: {
    id: string;
    title: string;
    user?: {
      full_name: string;
      email: string;
      avatar_url: string;
    };
  };
  user?: {
    id: string;
    full_name: string;
    email: string;
    avatar_url: string;
  };
}

export default function BookingsPage() {
  const router = useRouter();
  const supabase = createClient();
  const { t } = useTranslation();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'my' | 'provider'>('my');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isProvider, setIsProvider] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [])

  useEffect(() => {
    checkAuth();
  }, []);

  useEffect(() => {
    if (!loading) {
      loadBookings();
    }
  }, [activeTab, statusFilter]);

  const checkAuth = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push('/login');
      return;
    }

    const { data: provider } = await supabase
      .from('providers')
      .select('id')
      .eq('user_id', user.id)
      .single();

    setIsProvider(!!provider);
    setLoading(false);
    loadBookings();
  };

  const loadBookings = async () => {
    setLoading(true);

    try {
      const params = new URLSearchParams();
      params.set('role', activeTab === 'provider' ? 'provider' : 'client');
      if (statusFilter !== 'all') {
        params.set('status', statusFilter);
      }

      const response = await fetch(`/api/bookings?${params.toString()}`);
      if (!response.ok) {
        console.error('Failed to load bookings:', response.status);
        setBookings([]);
        return;
      }

      const data = await response.json();
      setBookings(data.bookings || []);
    } catch (error) {
      console.error('Error loading bookings:', error);
      setBookings([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (bookingId: string, action: 'confirm' | 'cancel' | 'complete') => {
    setProcessingId(bookingId);

    try {
      const response = await fetch(`/api/bookings/${bookingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });

      if (response.ok) {
        loadBookings();
      } else {
        const data = await response.json();
        alert(data.error || t('common.error'));
      }
    } catch (error) {
      console.error('Action error:', error);
    } finally {
      setProcessingId(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="warning">{t('bookings.status.pending')}</Badge>;
      case 'confirmed':
        return <Badge variant="success">{t('bookings.status.confirmed')}</Badge>;
      case 'cancelled':
        return <Badge variant="default">{t('bookings.status.cancelled')}</Badge>;
      case 'completed':
        return <Badge variant="info">{t('bookings.status.completed')}</Badge>;
      default:
        return <Badge variant="default">{status}</Badge>;
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('uk-UA', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  const getTimeSlotLabel = (slot: string) => {
    const key = `bookings.timeSlots.${slot}`;
    const label = t(key);
    return label !== key ? label : slot;
  };

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <div className="flex items-center gap-3 mb-6">
          <Link href="/profile" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors">
            <ArrowLeft size={16} />
            {t('common.back')}
          </Link>
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium border border-[#6c8aff]/12">
            <Calendar size={16} className="mr-2" />
            {t('bookings.title')}
          </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{t('bookings.title')}</h1>
          <p className="text-gray-500 mt-2 text-lg">
            {activeTab === 'my' ? t('bookings.myBookings') : t('bookings.providerBookings')}
          </p>
        </div>
      </div>

      {/* Main Content */}
      <div className="min-h-[50vh]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="max-w-4xl">
            {isProvider && (
              <div className="flex gap-2 mb-6">
                <button
                  onClick={() => setActiveTab('my')}
                  className={`px-4 py-2 rounded-xl font-medium transition-all ${
                    activeTab === 'my'
                      ? 'bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15'
                      : 'bg-white/65 backdrop-blur-md text-gray-500 border border-white/60 hover:bg-white/85 hover:text-gray-700'
                  }`}
                >
                  {t('bookings.myBookings')}
                </button>
                <button
                  onClick={() => setActiveTab('provider')}
                  className={`px-4 py-2 rounded-xl font-medium transition-all ${
                    activeTab === 'provider'
                      ? 'bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15'
                      : 'bg-white/65 backdrop-blur-md text-gray-500 border border-white/60 hover:bg-white/85 hover:text-gray-700'
                  }`}
                >
                  {t('bookings.providerBookings')}
                </button>
              </div>
            )}

            <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
              {['all', 'pending', 'confirmed', 'completed', 'cancelled'].map((status) => (
                <button
                  key={status}
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${
                    statusFilter === status
                      ? 'bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15'
                      : 'bg-white/65 backdrop-blur-md text-gray-500 border border-white/60 hover:bg-white/85 hover:text-gray-700'
                  }`}
                >
                  {status === 'all' ? t('common.all') : t(`bookings.status.${status}`)}
                </button>
              ))}
            </div>

            {loading ? (
              <BookingListSkeleton />
            ) : bookings.length === 0 ? (
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl py-12 text-center">
                <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gray-100 flex items-center justify-center">
                  <Calendar size={40} className="text-gray-600" />
                </div>
                <h3 className="text-xl font-semibold text-[#111827] mb-2">
                  {t('bookings.noBookings')}
                </h3>
                <p className="text-gray-500 mb-4">{t('bookings.noBookings')}</p>
                {activeTab === 'my' && (
                  <Link href="/providers">
                    <Button className="rounded-xl mt-2">{t('nav.providers')}</Button>
                  </Link>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {bookings.map((booking) => (
                  <div key={booking.id} className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 hover:bg-white/88 hover:border-white/80 hover:shadow-glass-hover hover:-translate-y-1 transition-all duration-500">
                    <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                      <div className="flex items-start gap-3 sm:gap-4">
                        {activeTab === 'my' ? (
                          <Avatar
                            src={booking.provider?.user?.avatar_url}
                            name={booking.provider?.user?.full_name || 'M'}
                            size="lg"
                          />
                        ) : (
                          <Avatar
                            src={booking.user?.avatar_url}
                            name={booking.user?.full_name || 'K'}
                            size="lg"
                          />
                        )}

                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold text-[#111827]">
                              {activeTab === 'my'
                                ? booking.provider?.title
                                : booking.user?.full_name}
                            </h3>
                            {getStatusBadge(booking.status)}
                          </div>

                          <p className="text-sm text-gray-500 mb-2">
                            {activeTab === 'my'
                              ? booking.provider?.user?.full_name
                              : booking.user?.email}
                          </p>

                          <div className="space-y-1 text-sm">
                            <div className="flex items-center gap-2 text-gray-600">
                              <Calendar size={16} className="text-gray-500" />
                              <span className="font-medium">{formatDate(booking.booking_date)}</span>
                            </div>

                            {booking.time_slot && (
                              <div className="flex items-center gap-2 text-gray-500">
                                <Clock size={16} />
                                <span>{getTimeSlotLabel(booking.time_slot)}</span>
                              </div>
                            )}

                            {booking.service_description && (
                              <div className="flex items-start gap-2 text-gray-500">
                                <FileText size={16} className="mt-0.5" />
                                <span>{booking.service_description}</span>
                              </div>
                            )}

                            {booking.notes && (
                              <div className="flex items-start gap-2 text-gray-500">
                                <MessageCircle size={16} className="mt-0.5" />
                                <span>{booking.notes}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-row md:flex-col gap-2 flex-wrap md:flex-nowrap">
                        {activeTab === 'provider' && booking.status === 'pending' && (
                          <>
                            <Button
                              size="sm"
                              onClick={() => handleAction(booking.id, 'confirm')}
                              disabled={processingId === booking.id}
                              className="bg-[#22c55e] hover:bg-[#16a34a] rounded-xl"
                            >
                              {processingId === booking.id ? '...' : t('bookings.actions.confirm')}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleAction(booking.id, 'cancel')}
                              disabled={processingId === booking.id}
                              className="rounded-xl"
                            >
                              {t('bookings.actions.reject')}
                            </Button>
                          </>
                        )}

                        {activeTab === 'provider' && booking.status === 'confirmed' && (
                          <Button
                            size="sm"
                            onClick={() => handleAction(booking.id, 'complete')}
                            disabled={processingId === booking.id}
                            className="bg-[#6c8aff] hover:bg-[#5b7eff] rounded-xl"
                          >
                            {processingId === booking.id ? '...' : t('bookings.actions.complete')}
                          </Button>
                        )}

                        {activeTab === 'my' && (booking.status === 'pending' || booking.status === 'confirmed') && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleAction(booking.id, 'cancel')}
                            disabled={processingId === booking.id}
                            className="rounded-xl text-red-400 hover:bg-red-500/10"
                          >
                            {t('bookings.actions.cancel')}
                          </Button>
                        )}

                        {activeTab === 'my' && booking.status === 'completed' && (
                          <Link href={`/providers/${booking.provider_id}#reviews`}>
                            <Button size="sm" variant="outline" className="rounded-xl">
                              {t('bookings.actions.review')}
                            </Button>
                          </Link>
                        )}

                        <Link href={`/providers/${booking.provider_id}`}>
                          <Button size="sm" variant="ghost" className="text-sm text-gray-500 hover:text-gray-600 rounded-xl">
                            {t('bookings.actions.viewProvider')}
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
