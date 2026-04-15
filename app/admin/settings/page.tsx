'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/lib/i18n';
import { FormSkeleton } from '@/components/ui/skeleton';
import { Check, Shield } from 'lucide-react';

interface PlatformSettings {
  siteName: string;
  siteDescription: string;
  contactEmail: string;
  minPasswordLength: number;
  maxProvidersPerUser: number;
  maxImagesPerProvider: number;
  reviewModerationEnabled: boolean;
  autoApproveReviews: boolean;
  maintenanceMode: boolean;
  registrationEnabled: boolean;
  telegramBotUsername: string;
  supportTelegramUrl: string;
  conciergeEnabled: boolean;
}

const DEFAULT_SETTINGS: PlatformSettings = {
  siteName: 'Nativo',
  siteDescription: '',
  contactEmail: '',
  minPasswordLength: 8,
  maxProvidersPerUser: 1,
  maxImagesPerProvider: 10,
  reviewModerationEnabled: false,
  autoApproveReviews: true,
  maintenanceMode: false,
  registrationEnabled: true,
  telegramBotUsername: '',
  supportTelegramUrl: '',
  conciergeEnabled: true,
};

export default function AdminSettingsPage() {
  const router = useRouter();
  const supabase = createClient();
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_SETTINGS);
  const [savedSettings, setSavedSettings] = useState<PlatformSettings>(DEFAULT_SETTINGS);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Platform stats for display
  const [stats, setStats] = useState({
    dbSize: '—',
    totalUsers: 0,
    totalProviders: 0,
    totalReviews: 0,
    totalRequests: 0,
  });

  useEffect(() => {
    checkAdminAndLoad();
  }, []);

  const checkAdminAndLoad = async () => {
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      router.push('/login');
      return;
    }

    const { data: userProfile } = await (supabase as any).from('users').select('is_admin').eq('id', user.id).single();
    if (!userProfile?.is_admin) {
      router.push('/');
      return;
    }

    await Promise.all([loadSettings(), loadStats()]);
    setIsLoading(false);
  };

  const loadSettings = async () => {
    // Load settings from a settings table or localStorage
    // For now, we use a simple key-value approach in the settings table
    const { data } = await (supabase as any)
      .from('settings')
      .select('key, value');

    if (data && data.length > 0) {
      const loaded = { ...DEFAULT_SETTINGS };
      for (const row of data) {
        if (row.key in loaded) {
          const val = row.value;
          if (typeof (loaded as any)[row.key] === 'boolean') {
            (loaded as any)[row.key] = val === 'true' || val === true;
          } else if (typeof (loaded as any)[row.key] === 'number') {
            (loaded as any)[row.key] = parseInt(val) || (DEFAULT_SETTINGS as any)[row.key];
          } else {
            (loaded as any)[row.key] = val;
          }
        }
      }
      // Clear stale description that no longer matches the platform concept
      const staleDescriptions = [
        'Платформа поиска украинских специалистов в Германии',
        'Платформа пошуку українських спеціалістів у Німеччині',
        'Platform for finding Ukrainian specialists in Germany',
        'Plattform zur Suche ukrainischer Fachkräfte in Deutschland',
        'Platforma do znajdowania ukraińskich specjalistów w Niemczech',
        "Almanya'da Ukraynalı uzmanları bulmak için platform",
        'Platformă pentru găsirea specialiștilor ucraineni din Germania',
        'منصة للعثور على المتخصصين العرب في ألمانيا',
      ];
      if (staleDescriptions.includes(loaded.siteDescription)) {
        loaded.siteDescription = '';
      }

      setSettings(loaded);
      setSavedSettings(loaded);
    }
  };

  const loadStats = async () => {
    const [usersRes, providersRes, reviewsRes, requestsRes] = await Promise.all([
      supabase.from('users').select('id', { count: 'exact', head: true }),
      supabase.from('providers').select('id', { count: 'exact', head: true }),
      (supabase as any).from('reviews').select('id', { count: 'exact', head: true }),
      supabase.from('requests').select('id', { count: 'exact', head: true }),
    ]);

    setStats({
      dbSize: '—',
      totalUsers: usersRes.count || 0,
      totalProviders: providersRes.count || 0,
      totalReviews: reviewsRes.count || 0,
      totalRequests: requestsRes.count || 0,
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    setMessage(null);

    try {
      // Use server-side API route (admin client) to bypass RLS on the settings table
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `HTTP ${res.status}`);
      }

      setSavedSettings({ ...settings });
      setMessage({ type: 'success', text: t('admin.settings.saved') });
      // Re-run server components (layout) so settings like conciergeEnabled take effect immediately
      router.refresh();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || t('admin.settings.errorSaving') });
    }

    setIsSaving(false);
    setTimeout(() => setMessage(null), 3000);
  };

  const hasChanges = JSON.stringify(settings) !== JSON.stringify(savedSettings);

  if (isLoading) {
    return <FormSkeleton />;
  }

  return (
    <div className="min-h-screen">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="mb-8">
        <Link href="/admin" className="text-[#6c8aff] hover:text-[#5b7eff] mb-4 inline-block text-sm">
          &larr; {t('admin.backToPanel')}
        </Link>
        <h1 className="text-3xl font-bold text-[#111827]">{t('admin.settings.title')}</h1>
        <p className="text-gray-500 mt-2">{t('admin.settings.subtitle')}</p>
      </div>

      {/* Message */}
      {message && (
        <div
          className={`mb-6 p-4 rounded-xl text-sm ${
            message.type === 'success'
              ? 'bg-green-50 text-green-600 border border-green-200'
              : 'bg-red-500/10 text-red-400 border border-red-500/20'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Settings Forms */}
        <div className="lg:col-span-2 space-y-6">
          {/* General Settings */}
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-[#111827]">{t('admin.settings.general')}</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">
                  {t('admin.settings.siteName')}
                </label>
                <Input
                  value={settings.siteName}
                  onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">
                  {t('admin.settings.siteDescription')}
                </label>
                <Textarea
                  value={settings.siteDescription || t('admin.settings.siteDescriptionDefault')}
                  onChange={(e) => setSettings({ ...settings, siteDescription: e.target.value })}
                  rows={2}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">
                  {t('admin.settings.contactEmail')}
                </label>
                <Input
                  type="email"
                  value={settings.contactEmail}
                  onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                  placeholder="support@nativo.eu"
                />
              </div>
            </div>
          </div>

          {/* Security Settings */}
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-[#111827]">{t('admin.settings.security')}</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">
                  {t('admin.settings.minPasswordLength')}
                </label>
                <Input
                  type="number"
                  min={6}
                  max={32}
                  value={settings.minPasswordLength}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      minPasswordLength: Math.max(6, Math.min(32, parseInt(e.target.value) || 8)),
                    })
                  }
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-[#111827]">{t('admin.settings.registration')}</div>
                  <div className="text-sm text-gray-500">{t('admin.settings.registrationDesc')}</div>
                </div>
                <button
                  onClick={() =>
                    setSettings({ ...settings, registrationEnabled: !settings.registrationEnabled })
                  }
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    settings.registrationEnabled ? 'bg-[#6c8aff]' : 'bg-[#4b5563]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      settings.registrationEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-[#111827]">{t('admin.settings.maintenanceMode')}</div>
                  <div className="text-sm text-gray-500">{t('admin.settings.maintenanceModeDesc')}</div>
                </div>
                <button
                  onClick={() =>
                    setSettings({ ...settings, maintenanceMode: !settings.maintenanceMode })
                  }
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    settings.maintenanceMode ? 'bg-red-500' : 'bg-[#4b5563]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      settings.maintenanceMode ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Content Settings */}
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-[#111827]">{t('admin.settings.content')}</h2>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">
                    {t('admin.settings.maxProvidersPerUser')}
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={10}
                    value={settings.maxProvidersPerUser}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        maxProvidersPerUser: Math.max(1, parseInt(e.target.value) || 1),
                      })
                    }
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">
                    {t('admin.settings.maxImagesPerProfile')}
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={50}
                    value={settings.maxImagesPerProvider}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        maxImagesPerProvider: Math.max(1, parseInt(e.target.value) || 10),
                      })
                    }
                  />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-[#111827]">{t('admin.settings.reviewModeration')}</div>
                  <div className="text-sm text-gray-500">{t('admin.settings.reviewModerationDesc')}</div>
                </div>
                <button
                  onClick={() =>
                    setSettings({
                      ...settings,
                      reviewModerationEnabled: !settings.reviewModerationEnabled,
                    })
                  }
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    settings.reviewModerationEnabled ? 'bg-[#6c8aff]' : 'bg-[#4b5563]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      settings.reviewModerationEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-[#111827]">{t('admin.settings.autoApproveReviews')}</div>
                  <div className="text-sm text-gray-500">{t('admin.settings.autoApproveReviewsDesc')}</div>
                </div>
                <button
                  onClick={() =>
                    setSettings({ ...settings, autoApproveReviews: !settings.autoApproveReviews })
                  }
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    settings.autoApproveReviews ? 'bg-[#6c8aff]' : 'bg-[#4b5563]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      settings.autoApproveReviews ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Integration Settings */}
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-[#111827]">{t('admin.settings.integrations')}</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">
                  {t('admin.settings.telegramBot')}
                </label>
                <Input
                  value={settings.telegramBotUsername}
                  onChange={(e) =>
                    setSettings({ ...settings, telegramBotUsername: e.target.value })
                  }
                  placeholder="@nativo_bot"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">
                  {t('admin.settings.telegramSupport')}
                </label>
                <Input
                  value={settings.supportTelegramUrl}
                  onChange={(e) =>
                    setSettings({ ...settings, supportTelegramUrl: e.target.value })
                  }
                  placeholder="https://t.me/nativo_support"
                />
              </div>
            </div>
          </div>

          {/* AI Features Settings */}
          <div id="ai" className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl scroll-mt-8">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-[#111827]">{t('admin.settings.aiFeatures')}</h2>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-[#111827]">{t('admin.settings.conciergeEnabled')}</div>
                  <div className="text-sm text-gray-500">{t('admin.settings.conciergeEnabledDesc')}</div>
                </div>
                <button
                  onClick={() => setSettings({ ...settings, conciergeEnabled: !settings.conciergeEnabled })}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    settings.conciergeEnabled ? 'bg-[#6c8aff]' : 'bg-[#4b5563]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      settings.conciergeEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Save Button */}
          <div className="flex justify-end">
            <button
              onClick={handleSave}
              disabled={!hasChanges || isSaving}
              className="px-5 py-2.5 bg-[#6c8aff] hover:bg-[#5b7eff] text-white rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
            >
              {isSaving ? t('admin.settings.saving') : t('admin.settings.saveSettings')}
            </button>
          </div>
        </div>

        {/* Sidebar: Platform Info */}
        <div className="space-y-6">
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-[#111827]">{t('admin.settings.platformStats')}</h2>
            </div>
            <div className="p-6">
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500">{t('admin.settings.users')}</span>
                  <span className="font-medium text-[#111827]">{stats.totalUsers}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500">{t('admin.settings.providers')}</span>
                  <span className="font-medium text-[#111827]">{stats.totalProviders}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500">{t('admin.settings.reviews')}</span>
                  <span className="font-medium text-[#111827]">{stats.totalReviews}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500">{t('admin.settings.requests')}</span>
                  <span className="font-medium text-[#111827]">{stats.totalRequests}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-[#111827]">{t('admin.settings.information')}</h2>
            </div>
            <div className="p-6">
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">{t('admin.settings.version')}</span>
                  <span className="font-mono text-[#111827]">1.0.0</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Next.js</span>
                  <span className="font-mono text-[#111827]">14.x</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">{t('admin.settings.database')}</span>
                  <span className="font-mono text-[#111827]">Supabase</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-green-50 border border-green-200 rounded-2xl p-6">
            <div className="flex items-start gap-3">
              <Shield size={18} className="text-green-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-green-700">{t('admin.settings.serverSideActive')}</p>
                <p className="text-xs text-green-600 mt-1">{t('admin.settings.serverSideActiveDesc')}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    </div>
  );
}
