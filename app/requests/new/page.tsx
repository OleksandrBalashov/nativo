'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Check, Sparkles } from 'lucide-react';
import { PhotoToRequest } from '@/components/PhotoToRequest';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { ImageUpload } from '@/components/ui/image-upload';
import { RequestTemplates, type RequestTemplate } from '@/components/RequestTemplates';
import { getCitiesForCountry, SUPPORTED_COUNTRIES } from '@/types';
import { useTranslation } from '@/lib/i18n';
import { getCategoryName } from '@/lib/utils';

const DRAFT_KEY = 'nativo_request_draft';

const LANG_OPTIONS = [
  { code: 'uk', label: 'Українська' },
  { code: 'tr', label: 'Türkçe' },
  { code: 'ar', label: 'العربية' },
  { code: 'pl', label: 'Polski' },
  { code: 'ro', label: 'Română' },
  { code: 'de', label: 'Deutsch' },
  { code: 'en', label: 'English' },
];

interface DraftData {
  title: string;
  description: string;
  category_id: string;
  country: string;
  city: string;
  budget_from: string;
  budget_to: string;
  deadline: string;
  is_urgent: boolean;
  images: string[];
  preferred_languages: string[];
  savedAt: number;
}

export default function NewRequestPage() {
  const router = useRouter();
  const supabase = createClient();
  const { t, language } = useTranslation();

  const [categories, setCategories] = useState<any[]>([]);
  const [userId, setUserId] = useState<string>('');
  const [images, setImages] = useState<string[]>([]);
  const [preferredLanguages, setPreferredLanguages] = useState<string[]>([]);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category_id: '',
    country: 'DE',
    city: '',
    budget_from: '',
    budget_to: '',
    deadline: '',
    is_urgent: false,
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);

  // Load draft from localStorage
  useEffect(() => {
    const savedDraft = localStorage.getItem(DRAFT_KEY);
    if (savedDraft) {
      try {
        const draft: DraftData = JSON.parse(savedDraft);
        // Only restore if draft is less than 7 days old
        if (Date.now() - draft.savedAt < 7 * 24 * 60 * 60 * 1000) {
          setHasDraft(true);
        }
      } catch (e) {
        localStorage.removeItem(DRAFT_KEY);
      }
    }
  }, []);

  // Auto-save draft when form changes
  const saveDraft = useCallback(() => {
    const draft: DraftData = {
      ...formData,
      images,
      preferred_languages: preferredLanguages,
      savedAt: Date.now(),
    };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    setDraftSaved(true);
    setTimeout(() => setDraftSaved(false), 2000);
  }, [formData, images, preferredLanguages]);

  useEffect(() => {
    // Don't save if form is empty
    if (!formData.title && !formData.description) return;

    // Debounce save
    const timeout = setTimeout(saveDraft, 1000);
    return () => clearTimeout(timeout);
  }, [formData, images, preferredLanguages, saveDraft]);

  // Restore draft
  const restoreDraft = () => {
    const savedDraft = localStorage.getItem(DRAFT_KEY);
    if (savedDraft) {
      try {
        const draft: DraftData = JSON.parse(savedDraft);
        setFormData({
          title: draft.title || '',
          description: draft.description || '',
          category_id: draft.category_id || '',
          country: draft.country || 'DE',
          city: draft.city || '',
          budget_from: draft.budget_from || '',
          budget_to: draft.budget_to || '',
          deadline: draft.deadline || '',
          is_urgent: draft.is_urgent || false,
        });
        setImages(draft.images || []);
        setPreferredLanguages(draft.preferred_languages || []);
        setHasDraft(false);
      } catch (e) {
        console.error('Error restoring draft:', e);
      }
    }
  };

  // Clear draft
  const clearDraft = () => {
    localStorage.removeItem(DRAFT_KEY);
    setHasDraft(false);
  };

  // Apply template
  const handleTemplateSelect = (template: RequestTemplate) => {
    setFormData({
      ...formData,
      title: template.title,
      description: template.description,
      category_id: template.categoryId.toString(),
    });
  };

  useEffect(() => {
    async function init() {
      // Get user ID
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setUserId(user.id);

      // Fetch categories
      const { data } = await supabase
        .from('categories')
        .select('id, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro')
        .eq('is_active', true)
        .order('sort_order');
      if (data) setCategories(data);
    }
    init();
  }, []);

  const handleChange = (e: { target: { name?: string; value: string } }) => {
    if (e.target.name) {
      setFormData({ ...formData, [e.target.name]: e.target.value });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      // Check auth
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login?redirect=/requests/new');
        return;
      }

      // Validate budget range
      const budgetFrom = formData.budget_from ? parseFloat(formData.budget_from) : null;
      const budgetTo = formData.budget_to ? parseFloat(formData.budget_to) : null;
      if (budgetFrom !== null && budgetFrom < 0) {
        setError(t('requests.create.errorBudgetNegative') || 'Budget cannot be negative');
        setIsLoading(false);
        return;
      }
      if (budgetTo !== null && budgetTo < 0) {
        setError(t('requests.create.errorBudgetNegative') || 'Budget cannot be negative');
        setIsLoading(false);
        return;
      }
      if (budgetFrom !== null && budgetTo !== null && budgetFrom > budgetTo) {
        setError(t('requests.create.errorBudgetRange') || 'Budget "from" must be less than or equal to "to"');
        setIsLoading(false);
        return;
      }

      // Create request
      const { data, error: insertError } = await (supabase as any)
        .from('requests')
        .insert({
          user_id: user.id,
          title: formData.title,
          description: formData.description,
          category_id: parseInt(formData.category_id),
          country: formData.country,
          city: formData.city,
          budget_from: formData.budget_from ? parseFloat(formData.budget_from) : null,
          budget_to: formData.budget_to ? parseFloat(formData.budget_to) : null,
          deadline: formData.deadline || null,
          images: images,
          status: 'open',
          is_urgent: formData.is_urgent,
          require_verified: (formData as any).require_verified || false,
          preferred_languages: preferredLanguages,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      // Clear draft after successful submission
      localStorage.removeItem(DRAFT_KEY);

      router.push(`/requests/${data.id}`);
    } catch (err: any) {
      setError(err.message || t('requests.create.errorDefault'));
    } finally {
      setIsLoading(false);
    }
  };

  const categoryOptions = categories.map((c) => ({ value: c.id.toString(), label: getCategoryName(c, language) }));
  const countryOptions = SUPPORTED_COUNTRIES.map((c) => ({
    value: c.code,
    label: (c[`label_${language}` as keyof typeof c] as string) || c.label_en,
  }));
  const cityOptions = getCitiesForCountry(formData.country).map((city) => ({ value: city, label: city }));

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            <Plus size={16} className="mr-2" />
            {t('requests.create.title')}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{t('requests.create.title')}</h1>
          <p className="text-gray-500 mt-2 text-lg">{t('requests.create.subtitle')}</p>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-4 sm:p-6 md:p-8">
          {/* Draft restoration banner */}
          {hasDraft && (
            <div className="mb-4 p-4 bg-amber-500/10 border border-amber-500/15 rounded-xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-amber-400">
                    {t('requests.create.draftBanner')}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={restoreDraft}
                    className="text-sm text-[#5b7eff] hover:text-[#6c8aff] font-medium transition-colors"
                  >
                    {t('requests.create.draftRestore')}
                  </button>
                  <button
                    type="button"
                    onClick={clearDraft}
                    className="text-sm text-gray-500 hover:text-gray-900 transition-colors"
                  >
                    {t('requests.create.draftDelete')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Draft saved indicator */}
          {draftSaved && (
            <div className="mb-4 text-sm text-[#22c55e] flex items-center gap-1">
              <Check size={16} />
              {t('requests.create.draftSaved')}
            </div>
          )}

          {/* AI Photo-to-Request */}
          <PhotoToRequest onSuggestion={(suggestion, imageUrl) => {
            setFormData(prev => ({
              ...prev,
              title: suggestion.title || prev.title,
              description: suggestion.description || prev.description,
              category_id: suggestion.category_id?.toString() || prev.category_id,
              is_urgent: suggestion.is_urgent || prev.is_urgent,
              budget_from: suggestion.estimated_price_from?.toString() || prev.budget_from,
              budget_to: suggestion.estimated_price_to?.toString() || prev.budget_to,
            }))
            if (imageUrl) setImages(prev => [...prev, imageUrl])
          }} />

          {/* Request templates */}
          <RequestTemplates onSelect={handleTemplateSelect} />

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div role="alert" className="p-3 bg-red-500/10 text-red-400 rounded-2xl text-sm border border-red-500/15">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-[#111827] mb-1.5">{t('requests.create.titleLabel')} *</label>
              <div className="flex gap-2">
                <div className="flex-1">
                  <Input
                    name="title"
                    value={formData.title}
                    onChange={handleChange}
                    placeholder={t('requests.create.titlePlaceholder')}
                    required
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#111827] mb-1.5">{t('requests.create.description')} *</label>
              <Textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder={t('requests.create.descriptionPlaceholder')}
                rows={5}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#111827] mb-1.5">{t('requests.create.category')} *</label>
              <Select
                name="category_id"
                value={formData.category_id}
                onChange={handleChange}
                options={categoryOptions}
                placeholder={t('requests.create.categoryPlaceholder')}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="block text-sm font-medium text-[#111827] mb-1.5">{t('requests.create.country')}</label>
                <Select
                  name="country"
                  value={formData.country}
                  onChange={(e) => {
                    setFormData({ ...formData, country: e.target.value, city: '' });
                  }}
                  options={countryOptions}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#111827] mb-1.5">{t('requests.create.city')} *</label>
                <Select
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  options={cityOptions}
                  placeholder={t('requests.create.cityPlaceholder')}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="block text-sm font-medium text-[#111827] mb-1.5">{t('requests.create.budgetFrom')}</label>
                <Input
                  type="number"
                  name="budget_from"
                  value={formData.budget_from}
                  onChange={handleChange}
                  placeholder="50"
                  min="0"
                  step="1"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#111827] mb-1.5">{t('requests.create.budgetTo')}</label>
                <Input
                  type="number"
                  name="budget_to"
                  value={formData.budget_to}
                  onChange={handleChange}
                  placeholder="100"
                  min="0"
                  step="1"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#111827] mb-1.5">{t('requests.create.deadline')}</label>
              <Input
                type="date"
                name="deadline"
                value={formData.deadline}
                onChange={handleChange}
              />
            </div>

            {/* Urgent request toggle */}
            <div className="p-4 border border-amber-500/15 rounded-xl bg-amber-500/5">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.is_urgent}
                  onChange={(e) => setFormData({ ...formData, is_urgent: e.target.checked })}
                  className="w-5 h-5 mt-0.5 rounded border-gray-200 bg-[#f3f4f6] text-amber-500 focus:ring-amber-500"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm text-[#111827]">{t('requests.create.urgentLabel')}</span>
                    <span className="text-xs bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded-xl border border-amber-500/15">
                      {t('requests.create.urgentVisibility')}
                    </span>
                  </div>
                  <p className="text-sm text-gray-500 mt-1">
                    {t('requests.create.urgentDescription')}
                  </p>
                </div>
              </label>
            </div>

            {/* Verified only toggle */}
            <div className="p-4 border border-[#22c55e]/15 rounded-xl bg-[#22c55e]/5">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={(formData as any).require_verified || false}
                  onChange={(e) => setFormData({ ...formData, require_verified: e.target.checked } as any)}
                  className="w-5 h-5 mt-0.5 rounded border-gray-200 bg-[#f3f4f6] text-[#22c55e] focus:ring-[#22c55e]"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm text-[#111827]">{t('requests.create.verifiedOnlyLabel')}</span>
                    <span className="text-xs bg-[#22c55e]/10 text-[#22c55e] px-2 py-0.5 rounded-xl border border-[#22c55e]/15">
                      {t('requests.create.verifiedOnlyBadge')}
                    </span>
                  </div>
                  <p className="text-sm text-gray-500 mt-1">
                    {t('requests.create.verifiedOnlyDescription')}
                  </p>
                </div>
              </label>
            </div>

            {/* Preferred languages */}
            <div>
              <label className="block text-sm font-medium text-[#111827] mb-1">{t('requests.create.languagesLabel')}</label>
              <p className="text-xs text-gray-500 mb-2">{t('requests.create.languagesHint')}</p>
              <div className="flex flex-wrap gap-2">
                {LANG_OPTIONS.map(({ code, label }) => {
                  const selected = preferredLanguages.includes(code);
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        setPreferredLanguages(prev =>
                          prev.includes(code) ? prev.filter(l => l !== code) : [...prev, code]
                        );
                      }}
                      className={`px-3 py-1.5 text-sm rounded-xl border transition-colors ${
                        selected
                          ? 'bg-[#6c8aff] text-white border-[#6c8aff]'
                          : 'bg-white text-gray-600 border-gray-200 hover:border-[#6c8aff] hover:text-[#6c8aff]'
                      }`}
                    >
                      {label}
                      {selected && <span className="ml-1 text-xs opacity-75">#{preferredLanguages.indexOf(code) + 1}</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {userId && (
              <ImageUpload
                bucket="requests"
                userId={userId}
                multiple
                maxFiles={5}
                currentImages={images}
                onUpload={(urls) => setImages([...images, ...urls])}
                onRemove={(url) => setImages(images.filter((u) => u !== url))}
                label={t('requests.create.imagesLabel')}
                hint={t('requests.create.imagesHint')}
              />
            )}

            <Button type="submit" className="w-full bg-[#6c8aff] hover:bg-[#5b7eff] text-white font-medium text-sm rounded-xl" size="lg" isLoading={isLoading}>
              {t('requests.create.submit')}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
