'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslation } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import {
  CircleDollarSign, CheckCircle, Users, UserPlus, Repeat,
  ExternalLink, Wallet, Landmark, ShieldCheck, Loader2,
} from 'lucide-react';

interface ConnectStatus {
  connected: boolean;
  onboarding_complete: boolean;
  charges_enabled?: boolean;
  payouts_enabled?: boolean;
  available_balance?: number;
  pending_balance?: number;
}

interface PaymentRecord {
  id: string;
  type: string;
  amount: number;
  currency: string;
  status: string;
  description: string | null;
  created_at: string;
}

interface ClientAnalytics {
  total_clients: number;
  new_clients: number;
  repeat_clients: number;
  repeat_rate: number;
  total_bookings: number;
  repeat_bookings: number;
}

export default function EarningsPage() {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const [connectStatus, setConnectStatus] = useState<ConnectStatus | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [clientAnalytics, setClientAnalytics] = useState<ClientAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [connectLoading, setConnectLoading] = useState(false);
  const [dashboardLoading, setDashboardLoading] = useState(false);

  const success = searchParams.get('success');

  useEffect(() => {
    Promise.all([
      fetch('/api/stripe/connect').then((r) => r.json()),
      fetch('/api/escrow?role=provider').then((r) => r.json()),
      fetch('/api/providers/analytics/clients').then((r) => r.json()),
    ]).then(([status, escrowData, analytics]) => {
      setConnectStatus(status);
      setPayments(escrowData.data || []);
      setClientAnalytics(analytics.error ? null : analytics);
      setLoading(false);
    });
  }, []);

  const handleConnectSetup = async () => {
    setConnectLoading(true);
    try {
      const res = await fetch('/api/stripe/connect', { method: 'POST' });
      const { url } = await res.json();
      if (url) window.location.href = url;
    } finally {
      setConnectLoading(false);
    }
  };

  const handleOpenDashboard = useCallback(async () => {
    setDashboardLoading(true);
    try {
      const res = await fetch('/api/stripe/connect/dashboard', { method: 'POST' });
      const { url } = await res.json();
      if (url) window.open(url, '_blank');
    } finally {
      setDashboardLoading(false);
    }
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-2 border-[#6c8aff] border-t-transparent rounded-full" />
      </div>
    );
  }

  // Calculate earnings
  const releasedPayments = payments.filter((p: any) => p.status === 'released');
  const pendingPayments = payments.filter((p: any) => p.status === 'funded');
  const totalEarned = releasedPayments.reduce((sum: number, p: any) => sum + (p.amount || 0), 0);
  const totalPending = pendingPayments.reduce((sum: number, p: any) => sum + (p.amount || 0), 0);
  const isConnected = connectStatus?.onboarding_complete;

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            <CircleDollarSign size={16} className="mr-2" />
            {t('earnings.title')}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{t('earnings.title')}</h1>
          <p className="text-gray-500 mt-2 text-lg">{t('earnings.payoutSetupDesc')}</p>
        </div>
      </div>

      {/* Main Content */}
      <div className="min-h-[50vh]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="max-w-4xl">
            {success && (
              <div role="status" className="mb-6 bg-[#22c55e]/10 text-[#22c55e] rounded-2xl p-3 text-sm border border-[#22c55e]/15">
                <div className="font-semibold">{t('earnings.connectSuccess')}</div>
                <p className="mt-1">{t('earnings.connectSuccessMessage')}</p>
              </div>
            )}

            {/* Payout Settings Card */}
            {isConnected ? (
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 mb-6">
                {/* Connected header */}
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#22c55e]/10 flex items-center justify-center">
                      <ShieldCheck size={20} className="text-[#22c55e]" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-[#111827]">{t('earnings.payoutSetup')}</h3>
                      <p className="text-sm text-[#22c55e] font-medium">{t('earnings.payoutReady')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#22c55e]/10">
                    <CheckCircle size={14} className="text-[#22c55e]" />
                    <span className="text-xs font-semibold text-[#22c55e]">{t('earnings.connected')}</span>
                  </div>
                </div>

                {/* Balance row */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="bg-[#f9fafb] rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Wallet size={16} className="text-[#5b7eff]" />
                      <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{t('earnings.availableBalance')}</p>
                    </div>
                    <p className="text-2xl font-bold text-[#111827]">
                      {(connectStatus?.available_balance ?? 0).toFixed(2)} &euro;
                    </p>
                  </div>
                  <div className="bg-[#f9fafb] rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Loader2 size={16} className="text-amber-500" />
                      <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{t('earnings.pendingBalance')}</p>
                    </div>
                    <p className="text-2xl font-bold text-amber-500">
                      {(connectStatus?.pending_balance ?? 0).toFixed(2)} &euro;
                    </p>
                  </div>
                </div>

                {/* Status indicators */}
                <div className="flex flex-wrap gap-3 mb-6">
                  <div className="flex items-center gap-1.5 text-xs text-gray-500">
                    <span className={`w-2 h-2 rounded-full ${connectStatus?.charges_enabled ? 'bg-[#22c55e]' : 'bg-gray-300'}`} />
                    {t('earnings.chargesEnabled')}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-gray-500">
                    <span className={`w-2 h-2 rounded-full ${connectStatus?.payouts_enabled ? 'bg-[#22c55e]' : 'bg-gray-300'}`} />
                    {t('earnings.payoutsEnabled')}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <Button
                    onClick={handleOpenDashboard}
                    disabled={dashboardLoading}
                    className="rounded-xl flex-1"
                  >
                    {dashboardLoading ? (
                      <Loader2 size={16} className="animate-spin mr-2" />
                    ) : (
                      <Landmark size={16} className="mr-2" />
                    )}
                    {t('earnings.manageBankAccount')}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleOpenDashboard}
                    disabled={dashboardLoading}
                    className="rounded-xl border-gray-200 text-gray-700 hover:bg-gray-50 flex-1"
                  >
                    <ExternalLink size={16} className="mr-2" />
                    {t('earnings.openDashboard')}
                  </Button>
                </div>
              </div>
            ) : (
              /* Not connected */
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 mb-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#6c8aff]/10 flex items-center justify-center">
                      <Landmark size={20} className="text-[#5b7eff]" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-[#111827]">{t('earnings.payoutSetup')}</h3>
                      <p className="text-sm text-gray-500 mt-0.5">{t('earnings.payoutSetupDesc')}</p>
                    </div>
                  </div>
                  <Button onClick={handleConnectSetup} disabled={connectLoading} className="rounded-xl shrink-0">
                    {connectLoading ? (
                      <Loader2 size={16} className="animate-spin mr-2" />
                    ) : (
                      <Wallet size={16} className="mr-2" />
                    )}
                    {connectLoading ? t('common.loading') : t('earnings.setupPayout')}
                  </Button>
                </div>
              </div>
            )}

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 text-center">
                <p className="text-sm text-gray-500 mb-1.5">{t('earnings.totalEarned')}</p>
                <p className="text-3xl font-bold text-[#22c55e]">{totalEarned.toFixed(2)} &euro;</p>
              </div>
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 text-center">
                <p className="text-sm text-gray-500 mb-1.5">{t('earnings.pendingPayments')}</p>
                <p className="text-3xl font-bold text-amber-500">{totalPending.toFixed(2)} &euro;</p>
              </div>
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 text-center">
                <p className="text-sm text-gray-500 mb-1.5">{t('earnings.completedOrders')}</p>
                <p className="text-3xl font-bold text-[#111827]">{releasedPayments.length}</p>
              </div>
            </div>

            {/* Client Analytics */}
            {clientAnalytics && clientAnalytics.total_clients > 0 && (
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 mb-6">
                <div className="flex items-center gap-2 mb-5">
                  <Users size={20} className="text-[#5b7eff]" />
                  <h3 className="font-semibold text-[#111827]">{t('earnings.clientAnalytics')}</h3>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="text-center p-3 rounded-xl">
                    <p className="text-2xl font-bold text-[#111827]">{clientAnalytics.total_clients}</p>
                    <p className="text-xs text-gray-500 mt-1">{t('earnings.totalClients')}</p>
                  </div>
                  <div className="text-center p-3 bg-[#6c8aff]/5 rounded-xl">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <UserPlus size={14} className="text-[#5b7eff]" />
                      <p className="text-2xl font-bold text-[#5b7eff]">{clientAnalytics.new_clients}</p>
                    </div>
                    <p className="text-xs text-gray-500">{t('earnings.newClients')}</p>
                  </div>
                  <div className="text-center p-3 bg-[#22c55e]/5 rounded-xl">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <Repeat size={14} className="text-[#22c55e]" />
                      <p className="text-2xl font-bold text-[#22c55e]">{clientAnalytics.repeat_clients}</p>
                    </div>
                    <p className="text-xs text-gray-500">{t('earnings.repeatClients')}</p>
                  </div>
                  <div className="text-center p-3 bg-amber-50 rounded-xl">
                    <p className="text-2xl font-bold text-amber-600">{clientAnalytics.repeat_rate}%</p>
                    <p className="text-xs text-gray-500 mt-1">{t('earnings.repeatRate')}</p>
                  </div>
                </div>
                <p className="text-xs text-gray-400 mt-3 text-center">{t('earnings.repeatRateHint')}</p>
              </div>
            )}

            {/* Recent Transactions */}
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6">
              <h3 className="font-semibold text-[#111827] mb-4">{t('earnings.recentTransactions')}</h3>

              {payments.length > 0 ? (
                <div className="space-y-3">
                  {payments.slice(0, 20).map((payment: any) => (
                    <div key={payment.id} className="flex items-center justify-between py-3 border-b border-gray-200 last:border-0">
                      <div>
                        <p className="text-sm font-medium text-gray-600">
                          {payment.description || t('earnings.escrowPayment')}
                        </p>
                        <p className="text-xs text-gray-500">
                          {new Date(payment.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-[#111827]">{payment.amount?.toFixed(2)} &euro;</p>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${
                          payment.status === 'released'
                            ? 'bg-[#22c55e]/10 text-[#22c55e]'
                            : payment.status === 'funded'
                            ? 'bg-amber-500/10 text-amber-400'
                            : payment.status === 'disputed'
                            ? 'bg-red-500/10 text-red-400'
                            : 'bg-gray-100 text-gray-500'
                        }`}>
                          {payment.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-center py-8">{t('earnings.noTransactions')}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
