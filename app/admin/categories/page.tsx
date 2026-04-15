'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useTranslation } from '@/lib/i18n';
import { AdminTableSkeleton } from '@/components/ui/skeleton';

interface Category {
  id: number;
  slug: string;
  name_uk: string;
  name_ru: string;
  name_de: string;
  name_en: string | null;
  icon: string | null;
  parent_id: number | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  provider_count?: number;
}

export default function AdminCategoriesPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const supabase = createClient();
  const [isLoading, setIsLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    slug: '',
    name_uk: '',
    name_ru: '',
    name_de: '',
    name_en: '',
    icon: '',
    sort_order: 0,
    is_active: true,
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

    await loadCategories();
    setIsLoading(false);
  };

  const loadCategories = async () => {
    const { data, error } = await (supabase as any)
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true });

    if (error) {
      console.error('Error loading categories:', error);
      return;
    }

    const { data: providerCounts } = await (supabase as any)
      .from('providers')
      .select('category_id')
      .eq('is_active', true);

    const countMap: Record<number, number> = {};
    if (providerCounts) {
      for (const p of providerCounts) {
        if (p.category_id) {
          countMap[p.category_id] = (countMap[p.category_id] || 0) + 1;
        }
      }
    }

    setCategories(
      (data || []).map((cat: Category) => ({
        ...cat,
        provider_count: countMap[cat.id] || 0,
      }))
    );
  };

  const resetForm = () => {
    setFormData({
      slug: '',
      name_uk: '',
      name_ru: '',
      name_de: '',
      name_en: '',
      icon: '',
      sort_order: categories.length > 0
        ? Math.max(...categories.map((c) => c.sort_order)) + 1
        : 1,
      is_active: true,
    });
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setFormData({
      slug: cat.slug,
      name_uk: cat.name_uk,
      name_ru: cat.name_ru,
      name_de: cat.name_de,
      name_en: cat.name_en || '',
      icon: cat.icon || '',
      sort_order: cat.sort_order,
      is_active: cat.is_active,
    });
    setShowAddForm(false);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setShowAddForm(false);
    resetForm();
  };

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();
  };

  const handleSave = async () => {
    if (!formData.name_uk || !formData.slug || !formData.name_de) {
      alert(t('admin.categories.errorRequiredFields'));
      return;
    }

    const categoryData = {
      slug: formData.slug,
      name_uk: formData.name_uk,
      name_ru: formData.name_ru || formData.name_uk,
      name_de: formData.name_de,
      name_en: formData.name_en || null,
      icon: formData.icon || null,
      sort_order: formData.sort_order,
      is_active: formData.is_active,
    };

    if (editingId) {
      const { error } = await (supabase as any)
        .from('categories')
        .update(categoryData)
        .eq('id', editingId);

      if (error) {
        console.error('Error updating category:', error);
        alert(t('admin.categories.errorUpdating'));
        return;
      }
    } else {
      const { error } = await (supabase as any)
        .from('categories')
        .insert(categoryData);

      if (error) {
        console.error('Error creating category:', error);
        alert(t('admin.categories.errorCreating'));
        return;
      }
    }

    cancelEdit();
    await loadCategories();
  };

  const toggleActive = async (cat: Category) => {
    const { error } = await (supabase as any)
      .from('categories')
      .update({ is_active: !cat.is_active })
      .eq('id', cat.id);

    if (error) {
      console.error('Error toggling category:', error);
      alert(t('admin.categories.errorToggling'));
      return;
    }

    await loadCategories();
  };

  const moveCategory = async (cat: Category, direction: 'up' | 'down') => {
    const sorted = [...categories].sort((a, b) => a.sort_order - b.sort_order);
    const index = sorted.findIndex((c) => c.id === cat.id);
    const swapIndex = direction === 'up' ? index - 1 : index + 1;

    if (swapIndex < 0 || swapIndex >= sorted.length) return;

    const swapCat = sorted[swapIndex];
    const tempOrder = cat.sort_order;

    await Promise.all([
      (supabase as any)
        .from('categories')
        .update({ sort_order: swapCat.sort_order })
        .eq('id', cat.id),
      (supabase as any)
        .from('categories')
        .update({ sort_order: tempOrder })
        .eq('id', swapCat.id),
    ]);

    await loadCategories();
  };

  if (isLoading) {
    return <AdminTableSkeleton />;
  }

  const renderForm = () => (
    <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-6 mb-6">
      <h3 className="text-lg font-semibold text-[#111827] mb-4">
        {editingId ? t('admin.categories.editCategory') : t('admin.categories.newCategory')}
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-600 mb-1">
            {t('admin.categories.slug')}
          </label>
          <input
            value={formData.slug}
            onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
            placeholder={t('admin.categories.slugPlaceholder')}
            className="w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-2.5 text-[#111827] placeholder-[#6b7280] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-600 mb-1">
            {t('admin.categories.icon')}
          </label>
          <input
            value={formData.icon}
            onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
            placeholder={t('admin.categories.iconPlaceholder')}
            className="w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-2.5 text-[#111827] placeholder-[#6b7280] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-600 mb-1">
            {t('admin.categories.sortOrder')}
          </label>
          <input
            type="number"
            value={formData.sort_order}
            onChange={(e) =>
              setFormData({ ...formData, sort_order: parseInt(e.target.value) || 0 })
            }
            className="w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-2.5 text-[#111827] placeholder-[#6b7280] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-600 mb-1">
            {t('admin.categories.nameUk')}
          </label>
          <input
            value={formData.name_uk}
            onChange={(e) => {
              const newName = e.target.value;
              setFormData({
                ...formData,
                name_uk: newName,
                slug: !editingId && !formData.slug ? generateSlug(newName) : formData.slug,
              });
            }}
            placeholder={t('admin.categories.nameUkPlaceholder')}
            className="w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-2.5 text-[#111827] placeholder-[#6b7280] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-600 mb-1">
            {t('admin.categories.nameRu')}
          </label>
          <input
            value={formData.name_ru}
            onChange={(e) => setFormData({ ...formData, name_ru: e.target.value })}
            placeholder={t('admin.categories.nameRuPlaceholder')}
            className="w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-2.5 text-[#111827] placeholder-[#6b7280] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-600 mb-1">
            {t('admin.categories.nameDe')}
          </label>
          <input
            value={formData.name_de}
            onChange={(e) => setFormData({ ...formData, name_de: e.target.value })}
            placeholder={t('admin.categories.nameDePlaceholder')}
            className="w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-2.5 text-[#111827] placeholder-[#6b7280] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-600 mb-1">
            {t('admin.categories.nameEn')}
          </label>
          <input
            value={formData.name_en}
            onChange={(e) => setFormData({ ...formData, name_en: e.target.value })}
            placeholder={t('admin.categories.nameEnPlaceholder')}
            className="w-full bg-white/72 backdrop-blur-md border border-white/65 rounded-xl px-4 py-2.5 text-[#111827] placeholder-[#6b7280] focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/20 focus:outline-none transition-colors"
          />
        </div>
        <div className="flex items-end">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={formData.is_active}
              onChange={(e) =>
                setFormData({ ...formData, is_active: e.target.checked })
              }
              className="w-4 h-4 rounded border-gray-200 text-[#6c8aff] focus:ring-[#6c8aff] bg-white"
            />
            <span className="text-sm font-medium text-[#111827]">{t('admin.categories.active')}</span>
          </label>
        </div>
      </div>
      <div className="flex gap-2 mt-4">
        <button
          onClick={handleSave}
          className="px-5 py-2.5 bg-[#6c8aff] hover:bg-[#5b7eff] text-white rounded-xl text-sm font-medium transition-colors"
        >
          {editingId ? t('admin.categories.save') : t('admin.categories.create')}
        </button>
        <button
          onClick={cancelEdit}
          className="px-5 py-2.5 bg-gray-50 border border-gray-200 text-gray-600 hover:text-[#111827] rounded-xl text-sm font-medium transition-colors"
        >
          {t('admin.categories.cancel')}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.06)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <div className="flex items-center justify-between">
            <div>
              <Link href="/admin" className="text-[#6c8aff] hover:text-[#5b7eff] mb-4 inline-block text-sm">
                &larr; {t('admin.backToPanel')}
              </Link>
              <div className="flex items-center gap-3 mb-4">
                <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-orange-50 text-orange-600 text-sm font-medium border border-orange-200">
                  Admin
                </span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold text-[#111827] tracking-tight">{t('admin.categories.title')}</h1>
              <p className="text-gray-500 mt-2 text-lg">
                {t('admin.categories.totalCount', {
                  total: categories.length,
                  active: categories.filter((c) => c.is_active).length
                })}
              </p>
            </div>
            {!showAddForm && !editingId && (
              <button
                onClick={() => {
                  resetForm();
                  setShowAddForm(true);
                }}
                className="px-5 py-2.5 bg-[#6c8aff] hover:bg-[#5b7eff] text-white rounded-xl text-sm font-medium transition-colors"
              >
                {t('admin.categories.addCategory')}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Add/Edit Form */}
        {(showAddForm || editingId) && renderForm()}

        {/* Categories Table */}
        <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider w-16">#</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('admin.categories.category')}</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('admin.categories.slug')}</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">DE</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('admin.categories.providers')}</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('admin.categories.status')}</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('admin.categories.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat, index) => (
                  <tr
                    key={cat.id}
                    className={`border-b border-gray-100 hover:bg-gray-50 transition-colors duration-200 ${!cat.is_active ? 'opacity-50' : ''}`}
                  >
                    <td className="px-4 py-3 text-sm text-gray-500">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => moveCategory(cat, 'up')}
                          disabled={index === 0}
                          className="text-gray-500 hover:text-[#111827] disabled:opacity-30 disabled:cursor-not-allowed"
                          title={t('admin.categories.moveUp')}
                        >
                          &#9650;
                        </button>
                        <button
                          onClick={() => moveCategory(cat, 'down')}
                          disabled={index === categories.length - 1}
                          className="text-gray-500 hover:text-[#111827] disabled:opacity-30 disabled:cursor-not-allowed"
                          title={t('admin.categories.moveDown')}
                        >
                          &#9660;
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{cat.icon || '📁'}</span>
                        <div>
                          <div className="font-medium text-[#111827] text-sm">{cat.name_uk}</div>
                          <div className="text-xs text-gray-500">{cat.name_ru}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <code className="text-sm text-[#111827] bg-gray-50 px-2 py-0.5 rounded">
                        {cat.slug}
                      </code>
                    </td>
                    <td className="px-4 py-3 text-sm text-[#111827]">{cat.name_de}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-sm font-medium text-[#111827]">
                        {cat.provider_count || 0}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${
                        cat.is_active
                          ? 'bg-green-50 text-green-600'
                          : 'bg-gray-100 text-gray-500'
                      }`}>
                        {cat.is_active ? t('admin.categories.statusActive') : t('admin.categories.statusInactive')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => startEdit(cat)}
                          className="text-gray-600 hover:text-[#111827] text-xs transition-colors"
                        >
                          {t('admin.categories.edit')}
                        </button>
                        <button
                          onClick={() => toggleActive(cat)}
                          className="text-gray-600 hover:text-[#111827] text-xs transition-colors"
                        >
                          {cat.is_active ? t('admin.categories.disable') : t('admin.categories.enable')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {categories.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              {t('admin.categories.noCategories')}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
