'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { Users } from 'lucide-react';

interface ReferralCode {
  id: string;
  code: string;
  type: string;
  uses_count: number;
  reward_type: string;
  reward_value: number;
  is_active: boolean;
}

interface ReferralStats {
  total_referred: number;
  activated: number;
  pending: number;
}

export default function ReferralsPage() {
  const { t } = useTranslation();
  const [codes, setCodes] = useState<ReferralCode[]>([]);
  const [stats, setStats] = useState<ReferralStats>({ total_referred: 0, activated: 0, pending: 0 });
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch('/api/referrals')
      .then((r) => r.json())
      .then((data) => {
        setCodes(data.codes || []);
        setStats(data.stats || { total_referred: 0, activated: 0, pending: 0 });
      })
      .finally(() => setLoading(false));
  }, []);

  const createCode = async (type: string) => {
    setCreating(true);
    try {
      const res = await fetch('/api/referrals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type }),
      });
      const code = await res.json();
      if (code.id) {
        setCodes((prev) => [code, ...prev]);
      }
    } finally {
      setCreating(false);
    }
  };

  const copyLink = (code: string) => {
    const url = `${window.location.origin}/register?ref=${code}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-2 border-[#6c8aff] border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            <Users size={16} className="mr-2" />
            {t('referrals.title')}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{t('referrals.title')}</h1>
          <p className="text-gray-500 mt-2 text-lg">{t('referrals.subtitle')}</p>
        </div>
      </div>

      {/* Main Content */}
      <div className="min-h-[50vh]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="max-w-3xl">
            {/* Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-6">
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-4 text-center">
                <p className="text-3xl font-bold text-[#5b7eff]">{stats.total_referred}</p>
                <p className="text-sm text-gray-500">{t('referrals.totalReferred')}</p>
              </div>
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-4 text-center">
                <p className="text-3xl font-bold text-[#22c55e]">{stats.activated}</p>
                <p className="text-sm text-gray-500">{t('referrals.activated')}</p>
              </div>
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-4 text-center">
                <p className="text-3xl font-bold text-amber-500">{stats.pending}</p>
                <p className="text-sm text-gray-500">{t('referrals.pending')}</p>
              </div>
            </div>

            {/* How it works */}
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 mb-6">
              <h2 className="font-semibold text-[#111827] mb-4">{t('referrals.howItWorks')}</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center">
                  <div className="w-10 h-10 rounded-full bg-[#6c8aff]/10 text-[#5b7eff] flex items-center justify-center mx-auto mb-2 text-lg font-bold">1</div>
                  <p className="text-sm text-gray-600">{t('referrals.step1')}</p>
                </div>
                <div className="text-center">
                  <div className="w-10 h-10 rounded-full bg-[#6c8aff]/10 text-[#5b7eff] flex items-center justify-center mx-auto mb-2 text-lg font-bold">2</div>
                  <p className="text-sm text-gray-600">{t('referrals.step2')}</p>
                </div>
                <div className="text-center">
                  <div className="w-10 h-10 rounded-full bg-[#6c8aff]/10 text-[#5b7eff] flex items-center justify-center mx-auto mb-2 text-lg font-bold">3</div>
                  <p className="text-sm text-gray-600">{t('referrals.step3')}</p>
                </div>
              </div>
            </div>

            {/* Referral Codes */}
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-[#111827]">{t('referrals.yourCodes')}</h2>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => createCode('user')} disabled={creating} className="rounded-xl">
                    {t('referrals.inviteFriend')}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => createCode('provider')} disabled={creating} className="rounded-xl">
                    {t('referrals.inviteProvider')}
                  </Button>
                </div>
              </div>

              {codes.length > 0 ? (
                <div className="space-y-3">
                  {codes.map((code) => (
                    <div key={code.id} className="flex items-center justify-between py-3 px-4 bg-gray-50 rounded-2xl border border-gray-200">
                      <div>
                        <code className="text-sm font-mono font-bold text-[#5b7eff]">{code.code}</code>
                        <div className="flex items-center gap-2 mt-1">
                          <span className={`text-xs px-2 py-0.5 rounded-full ${code.type === 'provider' ? 'bg-[#6c8aff]/10 text-[#5b7eff]' : 'bg-[#22c55e]/10 text-[#22c55e]'}`}>
                            {code.type === 'provider' ? t('referrals.typeProvider') : t('referrals.typeUser')}
                          </span>
                          <span className="text-xs text-gray-500">
                            {code.uses_count} {t('referrals.uses')}
                          </span>
                        </div>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => copyLink(code.code)} className="rounded-xl">
                        {copied ? t('common.copied') : t('referrals.copyLink')}
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-center py-6">{t('referrals.noCodes')}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
