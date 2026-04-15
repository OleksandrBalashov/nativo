'use client';

import { useState, useEffect, useRef } from 'react';
import { Calculator, ChevronDown, Search } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { getCategoryName } from '@/lib/utils';

interface PriceEstimate {
  category: any;
  avg_price_from: number | null;
  avg_price_to: number | null;
  min_price: number | null;
  max_price: number | null;
  provider_count: number;
}

interface PriceCalculatorProps {
  className?: string;
}

export function PriceCalculator({ className }: PriceCalculatorProps) {
  const { t, language } = useTranslation();
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedLabel, setSelectedLabel] = useState('');
  const [city, setCity] = useState('');
  const [estimate, setEstimate] = useState<PriceEstimate | null>(null);
  const [loading, setLoading] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    async function loadCategories() {
      try {
        const res = await fetch('/api/categories');
        const data = await res.json();
        setCategories(data.data || data || []);
      } catch {
        // Silent fail
      }
    }
    loadCategories();
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
        setSearch('');
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (dropdownOpen && searchRef.current) {
      searchRef.current.focus();
    }
  }, [dropdownOpen]);

  // Build grouped categories: parents with their children
  const parentCategories = categories.filter((c: any) => c.parent_id == null);
  const childCategories = categories.filter((c: any) => c.parent_id != null);

  const filteredChildren = search
    ? childCategories.filter((c: any) => {
        const name = getCategoryName(c, language).toLowerCase();
        return name.includes(search.toLowerCase());
      })
    : childCategories;

  function selectCategory(cat: any) {
    setSelectedCategory(cat.slug);
    setSelectedLabel(`${cat.icon || ''} ${getCategoryName(cat, language)}`);
    setDropdownOpen(false);
    setSearch('');
  }

  async function calculate() {
    if (!selectedCategory) return;

    setLoading(true);
    try {
      const params = new URLSearchParams({ category: selectedCategory });
      if (city) params.set('city', city);

      const res = await fetch(`/api/prices/average?${params}`);
      const data = await res.json();
      if (data.prices && data.prices.length > 0) {
        setEstimate(data.prices[0]);
      } else {
        setEstimate(null);
      }
    } catch {
      setEstimate(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={`bg-white/88 backdrop-blur-xl rounded-2xl shadow-glass-strong border border-white/70 p-6 ${className || ''}`}>
      <h3 className="text-lg font-semibold text-gray-900 mb-1 flex items-center gap-2">
        <Calculator size={20} className="text-[#6c8aff]" />
        {t('prices.calculator.title')}
      </h3>
      <p className="text-sm text-gray-500 mb-4">{t('prices.calculator.subtitle')}</p>

      <div className="space-y-3">
        {/* Category selector — custom dropdown */}
        <div>
          <label className="block text-sm font-medium text-gray-900 mb-1">
            {t('prices.calculator.selectCategory')}
          </label>
          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="w-full flex items-center justify-between rounded-xl border border-white/65 bg-white/72 backdrop-blur-md text-gray-900 px-3 py-2.5 text-sm hover:border-white/80 focus:ring-2 focus:ring-[#6c8aff]/12 focus:border-[#6c8aff]/45 transition-all duration-200 text-left"
            >
              <span className={selectedCategory ? 'text-gray-900' : 'text-gray-400'}>
                {selectedCategory ? selectedLabel : t('prices.calculator.chooseCategory')}
              </span>
              <ChevronDown size={16} className={`text-gray-400 transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {dropdownOpen && (
              <div className="absolute z-50 mt-1 w-full bg-white rounded-xl border border-gray-200/80 shadow-[0_8px_32px_rgba(0,0,0,0.12),0_2px_8px_rgba(0,0,0,0.08)] max-h-64 overflow-hidden">
                {/* Search */}
                <div className="p-2 border-b border-gray-100">
                  <div className="relative">
                    <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      ref={searchRef}
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={t('common.search') + '...'}
                      className="w-full pl-8 pr-3 py-2 text-sm border border-gray-100 rounded-lg bg-gray-50 focus:outline-none focus:border-[#6c8aff]/30"
                    />
                  </div>
                </div>

                {/* Options */}
                <div className="overflow-y-auto max-h-48 py-1">
                  {search ? (
                    // Flat filtered list when searching
                    filteredChildren.length > 0 ? (
                      filteredChildren.map((cat: any) => (
                        <button
                          key={cat.slug}
                          type="button"
                          onClick={() => selectCategory(cat)}
                          className={`w-full text-left px-3 py-2 text-sm hover:bg-[#6c8aff]/5 transition-colors duration-150 ${selectedCategory === cat.slug ? 'bg-[#6c8aff]/8 text-[#5b7eff] font-medium' : 'text-gray-700'}`}
                        >
                          {cat.icon} {getCategoryName(cat, language)}
                        </button>
                      ))
                    ) : (
                      <p className="px-3 py-4 text-sm text-gray-400 text-center">{t('common.noResults')}</p>
                    )
                  ) : (
                    // Grouped by parent categories
                    parentCategories.map((parent: any) => {
                      const children = childCategories.filter((c: any) => c.parent_id === parent.id);
                      if (children.length === 0) return null;
                      return (
                        <div key={parent.id}>
                          <div className="px-3 py-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider bg-gray-50/50">
                            {parent.icon} {getCategoryName(parent, language)}
                          </div>
                          {children.map((cat: any) => (
                            <button
                              key={cat.slug}
                              type="button"
                              onClick={() => selectCategory(cat)}
                              className={`w-full text-left px-3 py-2 pl-6 text-sm hover:bg-[#6c8aff]/5 transition-colors duration-150 ${selectedCategory === cat.slug ? 'bg-[#6c8aff]/8 text-[#5b7eff] font-medium' : 'text-gray-700'}`}
                            >
                              {cat.icon} {getCategoryName(cat, language)}
                            </button>
                          ))}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* City (optional) */}
        <div>
          <label className="block text-sm font-medium text-gray-900 mb-1">
            {t('prices.calculator.cityOptional')}
          </label>
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder={t('prices.calculator.cityPlaceholder')}
            className="w-full rounded-xl border border-white/65 bg-white/72 backdrop-blur-md text-gray-900 placeholder:text-gray-400 px-3 py-2.5 text-sm hover:border-white/80 focus:ring-2 focus:ring-[#6c8aff]/12 focus:border-[#6c8aff]/45 transition-all duration-200"
          />
        </div>

        {/* Calculate button */}
        <button
          type="button"
          onClick={calculate}
          disabled={!selectedCategory || loading}
          className="w-full py-2.5 bg-[#6c8aff] text-white rounded-xl text-sm font-medium hover:bg-[#5b7eff] disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
        >
          {loading ? t('prices.calculator.calculating') : t('prices.calculator.calculate')}
        </button>

        {/* Result */}
        {estimate && (
          <div className="mt-4 p-4 bg-gradient-to-r from-[#6c8aff]/5 to-blue-500/10 rounded-xl border border-[#6c8aff]/10">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-2xl">{estimate.category?.icon}</span>
              <div>
                <p className="font-semibold text-gray-900">
                  {getCategoryName(estimate.category, language)}
                </p>
                <p className="text-xs text-gray-500">
                  {t('prices.calculator.basedOn', { count: estimate.provider_count })}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white/72 backdrop-blur-md rounded-xl p-3 text-center border border-white/60">
                <p className="text-xs text-gray-500 mb-1">{t('prices.calculator.averagePrice')}</p>
                <p className="text-xl font-bold text-[#6c8aff]">
                  {estimate.avg_price_from ?? '—'}
                  {estimate.avg_price_to ? `–${estimate.avg_price_to}` : ''} €
                </p>
              </div>
              <div className="bg-white/72 backdrop-blur-md rounded-xl p-3 text-center border border-white/60">
                <p className="text-xs text-gray-500 mb-1">{t('prices.calculator.priceRange')}</p>
                <p className="text-xl font-bold text-gray-900">
                  {estimate.min_price ?? '—'}–{estimate.max_price ?? '—'} €
                </p>
              </div>
            </div>
          </div>
        )}

        {estimate === null && !loading && selectedCategory && (
          <p className="text-sm text-gray-500 text-center py-2">
            {t('prices.calculator.noData')}
          </p>
        )}
      </div>
    </div>
  );
}
