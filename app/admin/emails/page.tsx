'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useTranslation } from '@/lib/i18n';
import { AdminTableSkeleton } from '@/components/ui/skeleton';
import { Mail, Eye } from 'lucide-react';

interface EmailTemplate {
  id: string;
  name: string;
  subject_uk: string;
  subject_de: string;
  subject_ru: string;
  subject_en: string;
  body_uk: string;
  body_de: string;
  body_ru: string;
  body_en: string;
  variables: string[];
  created_at: string;
  updated_at: string;
}

interface EmailLogEntry {
  id: string;
  template_id: string;
  recipient_email: string;
  subject: string;
  status: string;
  error: string | null;
  sent_at: string;
  sent_by: string;
}

type Tab = 'templates' | 'bulk';
type Audience = 'all' | 'providers' | 'custom';

export default function AdminEmailsPage() {
  const router = useRouter();
  const supabase = createClient();
  const { t } = useTranslation();

  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>('templates');

  // Templates state
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplate | null>(null);
  const [editForm, setEditForm] = useState({
    subject_uk: '',
    subject_de: '',
    subject_ru: '',
    subject_en: '',
    body_uk: '',
    body_de: '',
    body_ru: '',
    body_en: '',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  // Bulk send state
  const [bulkTemplateId, setBulkTemplateId] = useState('');
  const [audience, setAudience] = useState<Audience>('all');
  const [customEmails, setCustomEmails] = useState('');
  const [bulkVariables, setBulkVariables] = useState<Record<string, string>>({});
  const [sendLanguage, setSendLanguage] = useState<'uk' | 'de' | 'ru' | 'en'>('uk');
  const [showPreview, setShowPreview] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendResult, setSendResult] = useState<{ sentCount: number; errorCount: number; totalRecipients: number } | null>(null);

  // Email log state
  const [emailLog, setEmailLog] = useState<EmailLogEntry[]>([]);

  useEffect(() => {
    checkAdmin();
  }, []);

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
    await fetchData();
    setIsLoading(false);
  };

  const fetchData = async () => {
    try {
      const res = await fetch('/api/admin/emails');
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      setTemplates(data.templates || []);
      setEmailLog(data.log || []);
    } catch (err) {
      console.error('Failed to fetch email data:', err);
    }
  };

  const selectTemplate = (template: EmailTemplate) => {
    setSelectedTemplate(template);
    setEditForm({
      subject_uk: template.subject_uk,
      subject_de: template.subject_de,
      subject_ru: template.subject_ru,
      subject_en: template.subject_en,
      body_uk: template.body_uk,
      body_de: template.body_de,
      body_ru: template.body_ru,
      body_en: template.body_en,
    });
    setSaveMessage('');
  };

  const handleSaveTemplate = async () => {
    if (!selectedTemplate) return;

    setIsSaving(true);
    setSaveMessage('');

    try {
      const res = await fetch('/api/admin/emails', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedTemplate.id,
          ...editForm,
        }),
      });

      if (!res.ok) throw new Error('Failed to save');

      const data = await res.json();
      setSaveMessage(t('admin.emails.templateSaved'));

      setTemplates(prev =>
        prev.map(t => t.id === selectedTemplate.id ? { ...t, ...data.template } : t)
      );
      setSelectedTemplate(prev => prev ? { ...prev, ...data.template } : null);
    } catch (err) {
      setSaveMessage(t('admin.emails.saveError'));
    } finally {
      setIsSaving(false);
    }
  };

  const getSelectedBulkTemplate = useCallback(() => {
    return templates.find(t => t.id === bulkTemplateId) || null;
  }, [templates, bulkTemplateId]);

  const renderPreviewText = useCallback(() => {
    const template = getSelectedBulkTemplate();
    if (!template) return { subject: '', body: '' };

    const subjectSrc = sendLanguage === 'de' ? template.subject_de :
                      sendLanguage === 'ru' ? template.subject_ru :
                      sendLanguage === 'en' ? template.subject_en :
                      template.subject_uk;
    const bodySrc = sendLanguage === 'de' ? template.body_de :
                   sendLanguage === 'ru' ? template.body_ru :
                   sendLanguage === 'en' ? template.body_en :
                   template.body_uk;

    const replaceVars = (text: string) => {
      return text.replace(/\{\{(\w+)\}\}/g, (_, key) => {
        if (key === 'name' && !bulkVariables[key]) {
          return '[Ім\'я користувача]';
        }
        if (key === 'email' && !bulkVariables[key]) {
          return '[Email користувача]';
        }
        return bulkVariables[key] !== undefined ? bulkVariables[key] : `{{${key}}}`;
      });
    };

    return {
      subject: replaceVars(subjectSrc),
      body: replaceVars(bodySrc),
    };
  }, [getSelectedBulkTemplate, sendLanguage, bulkVariables]);

  const handleSendBulk = async () => {
    setShowConfirm(false);
    setIsSending(true);
    setSendResult(null);

    try {
      const payload: Record<string, any> = {
        templateId: bulkTemplateId,
        audience,
        variables: bulkVariables,
        language: sendLanguage,
      };

      if (audience === 'custom') {
        payload.customEmails = customEmails
          .split(/[\n,;]+/)
          .map((e: string) => e.trim())
          .filter((e: string) => e.length > 0);
      }

      const res = await fetch('/api/admin/emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Failed to send');
      }

      const result = await res.json();
      setSendResult(result);

      await fetchData();
    } catch (err: any) {
      setSendResult({ sentCount: 0, errorCount: 0, totalRecipients: 0 });
      console.error('Bulk send error:', err);
    } finally {
      setIsSending(false);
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

  const bulkTemplate = getSelectedBulkTemplate();
  const preview = renderPreviewText();

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.06)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <Link href="/admin" className="text-[#6c8aff] hover:text-[#5b7eff] text-sm mb-4 inline-block">
            &larr; {t('admin.emails.backToAdmin')}
          </Link>
          <div className="flex items-center gap-3 mb-4">
            <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-orange-50 text-orange-600 text-sm font-medium border border-orange-200">
              Admin
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#111827] tracking-tight">{t('admin.emails.title')}</h1>
          <p className="text-gray-500 mt-2 text-lg">{t('admin.emails.subtitle')}</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setActiveTab('templates')}
            className={`px-4 py-2 text-sm font-medium rounded-xl border transition-colors ${
              activeTab === 'templates'
                ? 'bg-blue-50 text-[#6c8aff] border-[#6c8aff]/20'
                : 'bg-white text-gray-500 border-gray-200'
            }`}
          >
            {t('admin.emails.tabTemplates')}
          </button>
          <button
            onClick={() => setActiveTab('bulk')}
            className={`px-4 py-2 text-sm font-medium rounded-xl border transition-colors ${
              activeTab === 'bulk'
                ? 'bg-blue-50 text-[#6c8aff] border-[#6c8aff]/20'
                : 'bg-white text-gray-500 border-gray-200'
            }`}
          >
            {t('admin.emails.tabBulkSend')}
          </button>
        </div>

        {/* Templates Tab */}
        {activeTab === 'templates' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Template List */}
            <div className="lg:col-span-1">
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-200">
                  <h2 className="text-base font-semibold text-[#111827]">{t('admin.emails.templateList')}</h2>
                </div>
                {templates.length === 0 ? (
                  <div className="p-5 text-gray-500 text-sm">
                    {t('admin.emails.noTemplates')}
                  </div>
                ) : (
                  <div>
                    {templates.map((template) => (
                      <button
                        key={template.id}
                        onClick={() => selectTemplate(template)}
                        className={`w-full text-left px-5 py-4 border-b border-gray-200 last:border-b-0 hover:bg-gray-50 transition-colors ${
                          selectedTemplate?.id === template.id ? 'bg-blue-50 border-l-4 border-l-[#6c8aff]' : ''
                        }`}
                      >
                        <div className="font-medium text-[#111827] text-sm">{template.name}</div>
                        <div className="text-sm text-gray-500 mt-1 truncate">
                          {template.subject_uk}
                        </div>
                        {template.variables.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {template.variables.map((v) => (
                              <span key={v} className="px-2 py-0.5 text-xs bg-blue-50 text-[#6c8aff] rounded-full">
                                {'{{' + v + '}}'}
                              </span>
                            ))}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Template Editor */}
            <div className="lg:col-span-2">
              {selectedTemplate ? (
                <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl">
                  <div className="px-6 py-4 border-b border-gray-200">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-semibold text-[#111827]">
                        {t('admin.emails.editing')} {selectedTemplate.name}
                      </h2>
                      {selectedTemplate.variables.length > 0 && (
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-gray-500">{t('admin.emails.variables')}</span>
                          {selectedTemplate.variables.map((v) => (
                            <span key={v} className="px-2 py-0.5 text-xs bg-blue-50 text-[#6c8aff] rounded-full">
                              {'{{' + v + '}}'}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="p-6">
                    <div className="space-y-6">
                      {/* Ukrainian */}
                      <div>
                        <h3 className="text-sm font-semibold text-[#111827] mb-3 flex items-center gap-2">
                          <span className="inline-block w-6 h-4 rounded bg-gradient-to-b from-blue-500 to-yellow-400"></span>
                          {t('admin.emails.ukrainian')}
                        </h3>
                        <div className="space-y-3">
                          <input
                            value={editForm.subject_uk}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, subject_uk: e.target.value }))}
                            placeholder={t('admin.emails.subjectUK')}
                            className="w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-2.5 text-[#111827] placeholder-[#6b7280] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors text-sm"
                          />
                          <textarea
                            value={editForm.body_uk}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, body_uk: e.target.value }))}
                            rows={8}
                            placeholder={t('admin.emails.bodyUK')}
                            className="w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-3 text-[#111827] placeholder-[#6b7280] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors text-sm resize-y"
                          />
                        </div>
                      </div>

                      {/* German */}
                      <div>
                        <h3 className="text-sm font-semibold text-[#111827] mb-3 flex items-center gap-2">
                          <span className="inline-block w-6 h-4 rounded" style={{ background: 'linear-gradient(to bottom, #000 33%, #D00 33%, #D00 66%, #FC0 66%)' }}></span>
                          {t('admin.emails.german')}
                        </h3>
                        <div className="space-y-3">
                          <input
                            value={editForm.subject_de}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, subject_de: e.target.value }))}
                            placeholder={t('admin.emails.subjectDE')}
                            className="w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-2.5 text-[#111827] placeholder-[#6b7280] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors text-sm"
                          />
                          <textarea
                            value={editForm.body_de}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, body_de: e.target.value }))}
                            rows={8}
                            placeholder={t('admin.emails.bodyDE')}
                            className="w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-3 text-[#111827] placeholder-[#6b7280] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors text-sm resize-y"
                          />
                        </div>
                      </div>

                      {/* Russian */}
                      <div>
                        <h3 className="text-sm font-semibold text-[#111827] mb-3 flex items-center gap-2">
                          <span className="inline-block w-6 h-4 rounded" style={{ background: 'linear-gradient(to bottom, white 33%, blue 33%, blue 66%, red 66%)' }}></span>
                          {t('admin.emails.russian')}
                        </h3>
                        <div className="space-y-3">
                          <input
                            value={editForm.subject_ru}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, subject_ru: e.target.value }))}
                            placeholder={t('admin.emails.subjectRU')}
                            className="w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-2.5 text-[#111827] placeholder-[#6b7280] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors text-sm"
                          />
                          <textarea
                            value={editForm.body_ru}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, body_ru: e.target.value }))}
                            rows={8}
                            placeholder={t('admin.emails.bodyRU')}
                            className="w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-3 text-[#111827] placeholder-[#6b7280] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors text-sm resize-y"
                          />
                        </div>
                      </div>

                      {/* English */}
                      <div>
                        <h3 className="text-sm font-semibold text-[#111827] mb-3 flex items-center gap-2">
                          <span className="inline-block w-6 h-4 rounded" style={{ background: 'linear-gradient(135deg, red 25%, white 25%, white 50%, red 50%, red 75%, white 75%)' }}></span>
                          {t('admin.emails.english')}
                        </h3>
                        <div className="space-y-3">
                          <input
                            value={editForm.subject_en}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, subject_en: e.target.value }))}
                            placeholder={t('admin.emails.subjectEN')}
                            className="w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-2.5 text-[#111827] placeholder-[#6b7280] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors text-sm"
                          />
                          <textarea
                            value={editForm.body_en}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, body_en: e.target.value }))}
                            rows={8}
                            placeholder={t('admin.emails.bodyEN')}
                            className="w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-3 text-[#111827] placeholder-[#6b7280] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors text-sm resize-y"
                          />
                        </div>
                      </div>

                      {/* Save */}
                      <div className="flex items-center gap-4 pt-2">
                        <button
                          onClick={handleSaveTemplate}
                          disabled={isSaving}
                          className="px-5 py-2.5 bg-[#6c8aff] hover:bg-[#5b7eff] text-white rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
                        >
                          {isSaving ? '...' : t('admin.emails.saveTemplate')}
                        </button>
                        {saveMessage && (
                          <span className={`text-sm font-medium ${saveMessage.includes('Помилка') ? 'text-red-400' : 'text-[#22c55e]'}`}>
                            {saveMessage}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl py-16 text-center">
                  <Mail size={48} className="mx-auto text-gray-300" />
                  <p className="mt-4 text-gray-500">{t('admin.emails.selectTemplatePrompt')}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Bulk Send Tab */}
        {activeTab === 'bulk' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Send Form */}
              <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl">
                <div className="px-6 py-4 border-b border-gray-200">
                  <h2 className="text-base font-semibold text-[#111827]">{t('admin.emails.bulkSendSettings')}</h2>
                </div>
                <div className="p-6 space-y-5">
                  {/* Template Selection */}
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">{t('admin.emails.template')}</label>
                    <select
                      value={bulkTemplateId}
                      onChange={(e) => { setBulkTemplateId(e.target.value); setBulkVariables({}); setShowPreview(false); setSendResult(null); }}
                      className="block w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-2.5 text-[#111827] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors"
                    >
                      <option value="">{t('admin.emails.selectTemplate')}</option>
                      {templates.map((t) => (
                        <option key={t.id} value={t.id}>{t.name} - {t.subject_uk}</option>
                      ))}
                    </select>
                  </div>

                  {/* Language */}
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">{t('admin.emails.emailLanguage')}</label>
                    <div className="flex gap-2 flex-wrap">
                      {[
                        { code: 'uk' as const, label: t('admin.emails.languageUkrainian') },
                        { code: 'de' as const, label: t('admin.emails.languageGerman') },
                        { code: 'ru' as const, label: t('admin.emails.languageRussian') },
                        { code: 'en' as const, label: t('admin.emails.languageEnglish') },
                      ].map((lang) => (
                        <button
                          key={lang.code}
                          onClick={() => setSendLanguage(lang.code)}
                          className={`px-4 py-2 rounded-xl border text-sm font-medium transition-colors ${
                            sendLanguage === lang.code
                              ? 'border-[#6c8aff] bg-blue-50 text-[#6c8aff]'
                              : 'border-gray-200 text-gray-500 hover:text-[#111827] hover:bg-gray-50'
                          }`}
                        >
                          {lang.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Audience */}
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">{t('admin.emails.audience')}</label>
                    <div className="space-y-2">
                      {[
                        { value: 'all' as Audience, label: t('admin.emails.audienceAll') },
                        { value: 'providers' as Audience, label: t('admin.emails.audienceProviders') },
                        { value: 'custom' as Audience, label: t('admin.emails.audienceCustom') },
                      ].map((opt) => (
                        <label key={opt.value} className="flex items-center gap-3 cursor-pointer">
                          <input
                            type="radio"
                            name="audience"
                            value={opt.value}
                            checked={audience === opt.value}
                            onChange={() => setAudience(opt.value)}
                            className="h-4 w-4 text-[#6c8aff] focus:ring-[#6c8aff] border-gray-200 bg-white"
                          />
                          <span className="text-sm text-gray-600">{opt.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Custom Emails */}
                  {audience === 'custom' && (
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">{t('admin.emails.customEmailsLabel')}</label>
                      <textarea
                        value={customEmails}
                        onChange={(e) => setCustomEmails(e.target.value)}
                        rows={5}
                        placeholder={t('admin.emails.customEmailsPlaceholder')}
                        className="w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-3 text-[#111827] placeholder-[#6b7280] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors text-sm resize-y"
                      />
                    </div>
                  )}

                  {/* Variables */}
                  {bulkTemplate && bulkTemplate.variables.length > 0 && (
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-2">{t('admin.emails.templateVariables')}</label>
                      <div className="space-y-3">
                        {bulkTemplate.variables.map((varName) => (
                          <div key={varName}>
                            <label className="block text-xs text-gray-500 mb-1">{`{{${varName}}}`}</label>
                            <input
                              value={bulkVariables[varName] || ''}
                              onChange={(e) => setBulkVariables((prev) => ({ ...prev, [varName]: e.target.value }))}
                              placeholder={t('admin.emails.variablePlaceholder', { var: varName })}
                              className="w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-2.5 text-[#111827] placeholder-[#6b7280] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors text-sm"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex gap-3 pt-2">
                    <button
                      onClick={() => setShowPreview(!showPreview)}
                      disabled={!bulkTemplateId}
                      className="px-5 py-2.5 bg-gray-50 border border-gray-200 text-gray-600 hover:text-[#111827] rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
                    >
                      {showPreview ? t('admin.emails.hidePreview') : t('admin.emails.showPreview')}
                    </button>
                    <button
                      onClick={() => setShowConfirm(true)}
                      disabled={!bulkTemplateId || isSending}
                      className="px-5 py-2.5 bg-[#6c8aff] hover:bg-[#5b7eff] text-white rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
                    >
                      {isSending ? '...' : t('admin.emails.sendBulk')}
                    </button>
                  </div>

                  {/* Send Result */}
                  {sendResult && (
                    <div className={`p-4 rounded-xl ${sendResult.sentCount > 0 ? 'bg-green-50 border border-green-200' : 'bg-red-500/10 border border-red-500/20'}`}>
                      <p className="font-medium text-sm text-[#111827]">
                        {sendResult.sentCount > 0
                          ? t('admin.emails.sendSuccess', { sent: sendResult.sentCount, total: sendResult.totalRecipients })
                          : t('admin.emails.sendFailed')}
                      </p>
                      {sendResult.errorCount > 0 && (
                        <p className="text-sm text-red-400 mt-1">{t('admin.emails.sendErrors', { count: sendResult.errorCount })}</p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Preview */}
              <div>
                {showPreview && bulkTemplate ? (
                  <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl">
                    <div className="px-6 py-4 border-b border-gray-200">
                      <h2 className="text-base font-semibold text-[#111827]">{t('admin.emails.previewTitle')}</h2>
                    </div>
                    <div className="p-6 space-y-4">
                      <div>
                        <div className="text-xs font-medium text-gray-500 uppercase mb-1">{t('admin.emails.previewSubject')}</div>
                        <div className="text-[#111827] font-medium text-sm">{preview.subject}</div>
                      </div>
                      <hr className="border-gray-200" />
                      <div>
                        <div className="text-xs font-medium text-gray-500 uppercase mb-2">{t('admin.emails.previewBody')}</div>
                        <div
                          className="bg-gray-50 rounded-xl p-4 text-sm text-gray-600 border border-gray-200"
                          style={{ fontFamily: 'Arial, sans-serif' }}
                          dangerouslySetInnerHTML={{ __html: preview.body.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>') }}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl py-16 text-center">
                    <Eye size={48} className="mx-auto text-gray-300" />
                    <p className="mt-4 text-gray-500">{t('admin.emails.previewPrompt')}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Email Log */}
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200">
                <h2 className="text-base font-semibold text-[#111827]">
                  {t('admin.emails.emailLog')}
                  <span className="text-sm font-normal text-gray-500 ml-2">{t('admin.emails.emailLogCount')}</span>
                </h2>
              </div>
              {emailLog.length === 0 ? (
                <div className="p-5 text-gray-500 text-sm text-center">{t('admin.emails.logEmpty')}</div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-200">
                          <th className="text-left px-5 py-3 text-gray-500 text-xs uppercase font-semibold tracking-wider">{t('admin.emails.logDate')}</th>
                          <th className="text-left px-5 py-3 text-gray-500 text-xs uppercase font-semibold tracking-wider">{t('admin.emails.logRecipient')}</th>
                          <th className="text-left px-5 py-3 text-gray-500 text-xs uppercase font-semibold tracking-wider">{t('admin.emails.logSubject')}</th>
                          <th className="text-left px-5 py-3 text-gray-500 text-xs uppercase font-semibold tracking-wider">{t('admin.emails.logStatus')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {emailLog.map((entry) => (
                          <tr key={entry.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors duration-200">
                            <td className="px-5 py-3 text-[#111827] whitespace-nowrap text-sm">{formatDate(entry.sent_at)}</td>
                            <td className="px-5 py-3 text-sm text-[#111827]">{entry.recipient_email}</td>
                            <td className="px-5 py-3 text-sm text-[#111827] max-w-xs truncate">{entry.subject}</td>
                            <td className="px-5 py-3">
                              <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${
                                entry.status === 'sent' ? 'bg-green-50 text-green-600' : 'bg-red-500/10 text-red-400'
                              }`}>
                                {entry.status === 'sent' ? t('admin.emails.statusSent') : t('admin.emails.statusError')}
                              </span>
                              {entry.error && <div className="text-xs text-red-400 mt-1">{entry.error}</div>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden">
                    {emailLog.map((entry) => (
                      <div key={entry.id} className="px-4 py-3 space-y-2 border-b border-gray-200">
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-sm font-medium text-gray-600 break-all">{entry.recipient_email}</div>
                          <span className={`shrink-0 px-2.5 py-0.5 text-xs font-medium rounded-full ${
                            entry.status === 'sent' ? 'bg-green-50 text-green-600' : 'bg-red-500/10 text-red-400'
                          }`}>
                            {entry.status === 'sent' ? t('admin.emails.statusSent') : t('admin.emails.statusError')}
                          </span>
                        </div>
                        <div className="text-sm text-gray-600">{entry.subject}</div>
                        <div className="text-xs text-gray-500">{formatDate(entry.sent_at)}</div>
                        {entry.error && <div className="text-xs text-red-400 bg-red-500/10 p-2 rounded-xl">{entry.error}</div>}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Confirmation Dialog */}
        {showConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl max-w-md w-full mx-4 p-6">
              <h3 className="text-lg font-semibold text-[#111827] mb-2">{t('admin.emails.confirmTitle')}</h3>
              <p className="text-gray-500 text-sm mb-1">{t('admin.emails.confirmMessage')}</p>
              <ul className="text-sm text-gray-600 mb-4 space-y-1">
                <li><span className="font-medium text-[#111827]">{t('admin.emails.confirmTemplate')}</span> {bulkTemplate?.name || '---'}</li>
                <li>
                  <span className="font-medium text-[#111827]">{t('admin.emails.confirmAudience')}</span>{' '}
                  {audience === 'all' ? t('admin.emails.audienceAll') : audience === 'providers' ? t('admin.emails.audienceProviders') : t('admin.emails.audienceCustom')}
                </li>
                <li>
                  <span className="font-medium text-[#111827]">{t('admin.emails.confirmLanguage')}</span>{' '}
                  {sendLanguage === 'uk' ? t('admin.emails.languageUkrainian') : sendLanguage === 'de' ? t('admin.emails.languageGerman') : sendLanguage === 'ru' ? t('admin.emails.languageRussian') : t('admin.emails.languageEnglish')}
                </li>
              </ul>
              <p className="text-sm text-[#f59e0b] font-medium mb-4">{t('admin.emails.confirmWarning')}</p>
              <div className="flex justify-end gap-3">
                <button onClick={() => setShowConfirm(false)} className="px-4 py-2 text-gray-500 hover:text-[#111827] text-sm transition-colors">
                  {t('admin.emails.confirmCancel')}
                </button>
                <button onClick={handleSendBulk} className="px-5 py-2.5 bg-[#6c8aff] hover:bg-[#5b7eff] text-white rounded-xl text-sm font-medium transition-colors">
                  {t('admin.emails.confirmSend')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
