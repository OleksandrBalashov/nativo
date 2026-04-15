'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { Pencil, AlertTriangle, ArrowLeft } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { ImageUpload } from '@/components/ui/image-upload';
import { getCitiesForCountry, SUPPORTED_COUNTRIES } from '@/types';
import { useTranslation } from '@/lib/i18n';
import { getCategoryName } from '@/lib/utils';
import { FormSkeleton } from '@/components/ui/skeleton';

export default function EditRequestPage() {
  const router = useRouter();
  const params = useParams();
  const requestId = params.id as string;
  const supabase = createClient();
  const { t, language } = useTranslation();

  const [categories, setCategories] = useState<{ id: number; name_uk: string; name_ru?: string; name_de?: string; name_en?: string }[]>([]);
  const [userId, setUserId] = useState<string>('');
  const [images, setImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category_id: '',
    country: 'DE',
    city: '',
    budget_from: '',
    budget_to: '',
    deadline: '',
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [canEdit, setCanEdit] = useState(false);

  useEffect(() => {
    async function init() {
      // Get user ID
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login?redirect=/requests/' + requestId + '/edit');
        return;
      }
      setUserId(user.id);

      // Fetch categories
      const { data: cats } = await supabase
        .from('categories')
        .select('id, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro')
        .eq('is_active', true)
        .order('sort_order');
      if (cats) setCategories(cats);

      // Fetch the request
      const { data: requestData, error } = await supabase
        .from('requests')
        .select('*')
        .eq('id', requestId)
        .single();

      const request = requestData as any;

      if (error || !request) {
        setError(t('requestEdit.notFound'));
        setLoading(false);
        return;
      }

      // Check ownership
      if (request.user_id !== user.id) {
        setError(t('requestEdit.onlyOwn'));
        setLoading(false);
        return;
      }

      // Check if can edit (no responses and status is open)
      if (request.responses_count > 0) {
        setError(t('requestEdit.hasResponses'));
        setLoading(false);
        return;
      }

      if (request.status !== 'open') {
        setError(t('requestEdit.onlyOpen'));
        setLoading(false);
        return;
      }

      setCanEdit(true);
      setFormData({
        title: request.title || '',
        description: request.description || '',
        category_id: request.category_id?.toString() || '',
        country: request.country || 'DE',
        city: request.city || '',
        budget_from: request.budget_from?.toString() || '',
        budget_to: request.budget_to?.toString() || '',
        deadline: request.deadline?.split('T')[0] || '',
      });
      setImages(request.images || []);
      setLoading(false);
    }
    init();
  }, [requestId, router]);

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
      const res = await fetch('/api/requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_id: requestId,
          title: formData.title,
          description: formData.description,
          category_id: formData.category_id ? parseInt(formData.category_id) : null,
          country: formData.country,
          city: formData.city,
          budget_from: formData.budget_from ? parseFloat(formData.budget_from) : null,
          budget_to: formData.budget_to ? parseFloat(formData.budget_to) : null,
          deadline: formData.deadline || null,
          images: images,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || t('requestEdit.updateError'));
      }

      router.push(`/requests/${requestId}`);
    } catch (err: any) {
      setError(err.message || t('requestEdit.updateError'));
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

  if (loading) {
    return <FormSkeleton />;
  }

  if (!canEdit) {
    return (
      <div className="min-h-screen">
        <div className="relative border-b border-gray-200">
          <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
            <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
              {t('requestEdit.title')}
            </span>
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{t('requestEdit.cannotEdit')}</h1>
          </div>
        </div>
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl p-8 shadow-card text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#f3f4f6] border border-gray-200 flex items-center justify-center">
              <AlertTriangle size={28} className="text-amber-400" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">{t('requestEdit.cannotEdit')}</h2>
            <p className="text-gray-500 text-sm mb-6">{error}</p>
            <Link href={`/requests/${requestId}`}>
              <button className="px-5 py-2.5 bg-[#6c8aff] text-white text-sm font-medium rounded-xl hover:bg-[#5b7eff] transition-colors shadow-lg shadow-[#6c8aff]/10">
                {t('requestEdit.backToRequest')}
              </button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative border-b border-gray-200 bg-white">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <Link href={`/requests/${requestId}`} className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors mb-4">
            <ArrowLeft size={16} />
            {t('common.back')}
          </Link>
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            <Pencil size={16} className="mr-2" />
            {t('requestEdit.title')}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{t('requestEdit.title')}</h1>
          <p className="text-gray-500 mt-2 text-lg">{t('requestEdit.subtitle')}</p>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-sm p-4 sm:p-6 md:p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div role="alert" className="p-3 bg-red-500/10 text-red-400 rounded-2xl text-sm border border-red-500/15">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-[#111827] mb-1.5">{t('requestEdit.titleLabel')}</label>
              <Input
                name="title"
                value={formData.title}
                onChange={handleChange}
                placeholder={t('requestEdit.titlePlaceholder')}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#111827] mb-1.5">{t('requestEdit.descriptionLabel')}</label>
              <Textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder={t('requestEdit.descriptionPlaceholder')}
                rows={5}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#111827] mb-1.5">{t('requestEdit.category')}</label>
              <Select
                name="category_id"
                value={formData.category_id}
                onChange={handleChange}
                options={categoryOptions}
                placeholder={t('requestEdit.categoryPlaceholder')}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="block text-sm font-medium text-[#111827] mb-1.5">{t('requestEdit.country') || t('common.country') || 'Country'}</label>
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
                <label className="block text-sm font-medium text-[#111827] mb-1.5">{t('requestEdit.city')}</label>
                <Select
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  options={cityOptions}
                  placeholder={t('requestEdit.cityPlaceholder')}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="block text-sm font-medium text-[#111827] mb-1.5">{t('requestEdit.budgetFrom')}</label>
                <Input
                  name="budget_from"
                  type="number"
                  value={formData.budget_from}
                  onChange={handleChange}
                  placeholder="0"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#111827] mb-1.5">{t('requestEdit.budgetTo')}</label>
                <Input
                  name="budget_to"
                  type="number"
                  value={formData.budget_to}
                  onChange={handleChange}
                  placeholder="1000"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#111827] mb-1.5">{t('requestEdit.deadline')}</label>
              <Input
                name="deadline"
                type="date"
                value={formData.deadline}
                onChange={handleChange}
              />
            </div>

            {/* Image upload */}
            {userId && (
              <div>
                <label className="block text-sm font-medium text-[#111827] mb-1.5">
                  {t('requestEdit.imagesLabel')}
                </label>
                <ImageUpload
                  bucket="requests"
                  userId={userId}
                  multiple
                  maxFiles={5}
                  currentImages={images}
                  onUpload={(urls) => setImages([...images, ...urls])}
                  onRemove={(url) => setImages(images.filter((i) => i !== url))}
                />
              </div>
            )}

            <div className="flex gap-4 pt-4">
              <Link href={`/requests/${requestId}`} className="flex-1">
                <button type="button" className="w-full px-4 py-2.5 bg-[#f3f4f6] text-gray-500 text-sm font-medium rounded-xl border border-gray-200 hover:border-gray-300 transition-colors">
                  {t('common.cancel')}
                </button>
              </Link>
              <Button type="submit" className="flex-1 bg-[#6c8aff] hover:bg-[#5b7eff] text-white font-medium text-sm rounded-xl" isLoading={isLoading}>
                {t('requestEdit.saveChanges')}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
