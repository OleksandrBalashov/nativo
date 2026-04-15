'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { Page } from '@/types/database';
import { useTranslation } from '@/lib/i18n';
import { AdminTableSkeleton } from '@/components/ui/skeleton';

type Language = 'uk' | 'de' | 'ru' | 'en';

export default function AdminPagesPage() {
  const router = useRouter();
  const supabase = createClient();
  const { t } = useTranslation();
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [pages, setPages] = useState<Page[]>([]);
  const [editingPage, setEditingPage] = useState<Page | null>(null);
  const [activeTab, setActiveTab] = useState<Language>('uk');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const LANGUAGES: { code: Language; label: string }[] = [
    { code: 'uk', label: t('admin.pages.title_uk') },
    { code: 'de', label: t('admin.pages.title_de') },
    { code: 'ru', label: t('admin.pages.title_ru') },
    { code: 'en', label: t('admin.pages.title_en') },
  ];

  useEffect(() => {
    const checkAdmin = async () => {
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

      setIsAdmin(true);
      loadPages();
    };

    checkAdmin();
  }, []);

  const loadPages = async () => {
    try {
      const res = await fetch('/api/admin/pages');
      const data = await res.json();
      if (data.pages) {
        setPages(data.pages);
      }
    } catch (error) {
      console.error('Error loading pages:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = (page: Page) => {
    setEditingPage({ ...page });
    setActiveTab('uk');
    setSaveMessage(null);
  };

  const handleCancelEdit = () => {
    setEditingPage(null);
    setSaveMessage(null);
  };

  const handleFieldChange = useCallback((field: string, value: string | boolean) => {
    setEditingPage(prev => prev ? { ...prev, [field]: value } : null);
  }, []);

  const handleSave = async () => {
    if (!editingPage) return;

    setSaving(true);
    setSaveMessage(null);

    try {
      const res = await fetch('/api/admin/pages', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingPage.id,
          title_uk: editingPage.title_uk,
          title_de: editingPage.title_de,
          title_ru: editingPage.title_ru,
          title_en: editingPage.title_en,
          content_uk: editingPage.content_uk,
          content_de: editingPage.content_de,
          content_ru: editingPage.content_ru,
          content_en: editingPage.content_en,
          is_published: editingPage.is_published,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to save');
      }

      // Update page in local state
      setPages(prev => prev.map(p => p.id === data.page.id ? data.page : p));
      setEditingPage(data.page);
      setSaveMessage({ type: 'success', text: t('admin.pages.saveSuccess') });
    } catch (error) {
      console.error('Error saving page:', error);
      setSaveMessage({ type: 'error', text: t('admin.pages.saveError') });
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (page: Page) => {
    try {
      const res = await fetch('/api/admin/pages', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: page.id,
          title_uk: page.title_uk,
          title_de: page.title_de,
          title_ru: page.title_ru,
          title_en: page.title_en,
          content_uk: page.content_uk,
          content_de: page.content_de,
          content_ru: page.content_ru,
          content_en: page.content_en,
          is_published: !page.is_published,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to toggle publish');
      }

      setPages(prev => prev.map(p => p.id === data.page.id ? data.page : p));

      // Also update editing page if it's the same one
      if (editingPage?.id === data.page.id) {
        setEditingPage(data.page);
      }
    } catch (error) {
      console.error('Error toggling publish:', error);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString('uk-UA', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (isLoading) {
    return <AdminTableSkeleton />;
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="min-h-screen">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="mb-8">
        <nav className="inline-flex items-center gap-1.5 text-sm text-gray-500 mb-4 leading-none">
          <Link href="/admin" className="inline-flex items-center hover:text-[#5b7eff] transition-colors">{t('admin.title')}</Link>
          <span className="text-gray-400" aria-hidden>/</span>
          <span className="text-[#111827]">{t('admin.sections.pages')}</span>
        </nav>
        <h1 className="text-3xl font-bold text-[#111827]">{t('admin.pages.title')}</h1>
        <p className="text-gray-500 mt-2">
          {t('admin.pages.subtitle')}
        </p>
      </div>

      {editingPage ? (
        /* Editor View */
        <div>
          {/* Editor Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-semibold text-[#111827]">
                {t('admin.pages.editingPage')} <span className="text-[#6c8aff]">/{editingPage.slug}</span>
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                {t('admin.pages.lastUpdated')} {formatDate(editingPage.updated_at)}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={handleCancelEdit}
                className="px-4 py-2 text-gray-600 bg-gray-50 border border-gray-200 hover:text-[#111827] rounded-xl transition-colors"
              >
                {t('admin.pages.backToList')}
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-6 py-2 bg-[#6c8aff] text-white rounded-xl hover:bg-[#5b7eff] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? t('admin.pages.saving') : t('admin.pages.save')}
              </button>
            </div>
          </div>

          {/* Save Message */}
          {saveMessage && (
            <div
              className={`mb-6 px-4 py-3 rounded-xl text-sm ${
                saveMessage.type === 'success'
                  ? 'bg-green-50 text-green-600 border border-green-200'
                  : 'bg-red-500/10 text-red-400 border border-red-500/20'
              }`}
            >
              {saveMessage.text}
            </div>
          )}

          {/* Publish Toggle */}
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-4 mb-6">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-medium text-[#111827]">{t('admin.pages.publishStatus')}</span>
                  <p className="text-sm text-gray-500">
                    {editingPage.is_published
                      ? t('admin.pages.publishedDesc')
                      : t('admin.pages.unpublishedDesc')}
                  </p>
                </div>
                <button
                  onClick={() => handleFieldChange('is_published', !editingPage.is_published)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    editingPage.is_published ? 'bg-[#22c55e]' : 'bg-[#4b5563]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      editingPage.is_published ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
          </div>

          {/* Language Tabs */}
          <div className="border-b border-gray-200 mb-6">
            <nav className="flex gap-0 -mb-px">
              {LANGUAGES.map(lang => (
                <button
                  key={lang.code}
                  onClick={() => setActiveTab(lang.code)}
                  className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === lang.code
                      ? 'border-[#6c8aff] text-[#111827]'
                      : 'border-transparent text-gray-500 hover:text-[#111827]'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </nav>
          </div>

          {/* Title & Content for active language */}
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6">
              <div className="space-y-6">
                {/* Title */}
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-2">
                    {t('admin.pages.pageTitle')} ({LANGUAGES.find(l => l.code === activeTab)?.label})
                  </label>
                  <input
                    type="text"
                    value={(editingPage[`title_${activeTab}` as keyof Page] as string) || ''}
                    onChange={(e) => handleFieldChange(`title_${activeTab}`, e.target.value)}
                    className="w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-2.5 text-[#111827] placeholder-[#6b7280] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors"
                    placeholder={`${t('admin.pages.pageTitlePlaceholder')} (${activeTab.toUpperCase()})`}
                  />
                </div>

                {/* Content */}
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-2">
                    {t('admin.pages.contentMarkdown', { lang: LANGUAGES.find(l => l.code === activeTab)?.label || activeTab })}
                  </label>
                  <textarea
                    value={(editingPage[`content_${activeTab}` as keyof Page] as string) || ''}
                    onChange={(e) => handleFieldChange(`content_${activeTab}`, e.target.value)}
                    rows={20}
                    className="w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-3 text-[#111827] placeholder-[#6b7280] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors font-mono text-sm leading-relaxed resize-y"
                    placeholder={`${t('admin.pages.contentPlaceholder')} (${activeTab.toUpperCase()})`}
                  />
                  <p className="mt-2 text-xs text-gray-500">
                    {t('admin.pages.markdownHelp')}
                  </p>
                </div>
              </div>
          </div>

          {/* Bottom Save */}
          <div className="mt-6 flex justify-end gap-3">
            <button
              onClick={handleCancelEdit}
              className="px-4 py-2 text-gray-600 bg-gray-50 border border-gray-200 hover:text-[#111827] rounded-xl transition-colors"
            >
              {t('admin.pages.cancel')}
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-6 py-2 bg-[#6c8aff] text-white rounded-xl hover:bg-[#5b7eff] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? t('admin.pages.saving') : t('admin.pages.save')}
            </button>
          </div>
        </div>
      ) : (
        /* Pages List View */
        <div className="space-y-3">
          {pages.length === 0 ? (
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl py-12 text-center">
                <p className="text-gray-500">
                  {t('admin.pages.noPages')}
                </p>
            </div>
          ) : (
            pages.map(page => (
              <div key={page.id} className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-4 hover:border-gray-300 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1">
                        <h3 className="text-lg font-semibold text-[#111827] truncate">
                          {page.title_uk || page.slug}
                        </h3>
                        <Badge variant={page.is_published ? 'success' : 'default'}>
                          {page.is_published ? t('admin.pages.published') : t('admin.pages.draft')}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-gray-500">
                        <span className="font-mono text-[#6c8aff]">/{page.slug}</span>
                        <span>
                          {t('admin.pages.updated')} {formatDate(page.updated_at)}
                        </span>
                        {page.title_de && (
                          <span className="text-gray-500">DE: {page.title_de}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 ml-4">
                      <button
                        onClick={() => handleTogglePublish(page)}
                        className={`px-3 py-1.5 text-sm rounded-xl transition-colors ${
                          page.is_published
                            ? 'text-orange-400 bg-orange-500/10 hover:bg-orange-500/20'
                            : 'text-[#22c55e] bg-green-50 hover:bg-green-100'
                        }`}
                      >
                        {page.is_published ? t('admin.pages.hide') : t('admin.pages.publish')}
                      </button>
                      <button
                        onClick={() => handleEdit(page)}
                        className="px-4 py-1.5 text-sm text-white bg-[#6c8aff] hover:bg-[#5b7eff] rounded-xl transition-colors"
                      >
                        {t('admin.pages.edit')}
                      </button>
                    </div>
                  </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
    </div>
  );
}
