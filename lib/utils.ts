import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { formatDistanceToNow, format } from 'date-fns';
import { uk, de, ru } from 'date-fns/locale';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Date formatting
const locales = { uk, de, ru, en: undefined };

export function formatRelativeTime(date: string | Date | null | undefined, locale: string = 'uk'): string {
  if (!date) return '';
  try {
    const dateObj = new Date(date);
    if (isNaN(dateObj.getTime())) return '';
    return formatDistanceToNow(dateObj, {
      addSuffix: true,
      locale: locales[locale as keyof typeof locales],
    });
  } catch {
    return '';
  }
}

export function formatDate(date: string | Date | null | undefined, locale: string = 'uk'): string {
  if (!date) return '';
  try {
    const dateObj = new Date(date);
    if (isNaN(dateObj.getTime())) return '';
    return format(dateObj, 'dd.MM.yyyy', {
      locale: locales[locale as keyof typeof locales],
    });
  } catch {
    return '';
  }
}

export function formatDateTime(date: string | Date | null | undefined, locale: string = 'uk'): string {
  if (!date) return '';
  try {
    const dateObj = new Date(date);
    if (isNaN(dateObj.getTime())) return '';
    return format(dateObj, 'dd.MM.yyyy HH:mm', {
      locale: locales[locale as keyof typeof locales],
    });
  } catch {
    return '';
  }
}

// Price formatting
export function formatPrice(price: number, currency: string = '€'): string {
  return `${price.toLocaleString('de-DE')}${currency}`;
}

export function formatPriceRange(
  from?: number,
  to?: number,
  unit?: string,
  t?: (key: string) => string,
  currencySymbol: string = '€'
): string {
  // Default to Ukrainian if no translation function provided (backward compatibility)
  const getUnitLabel = (unit: string) => {
    if (t) {
      return t(`common.priceUnit.${unit}`);
    }
    // Fallback to Ukrainian
    const unitLabels: Record<string, string> = {
      hour: '/год',
      project: '',
      sqm: '/м²',
      piece: '/шт',
    };
    return unitLabels[unit] || '';
  };

  const unitLabel = unit ? getUnitLabel(unit) : '';
  const cs = currencySymbol;

  if (from && to) {
    return `${from}-${to}${cs}${unitLabel}`;
  }
  if (from) {
    const fromText = t ? t('common.priceFrom') : 'від';
    return `${fromText} ${from}${cs}${unitLabel}`;
  }
  return t ? t('common.priceByAgreement') : 'За домовленістю';
}

// Get currency symbol for a country code
export function getCurrencySymbol(countryCode: string): string {
  const map: Record<string, string> = {
    DE: '€', AT: '€', NL: '€', BE: '€', FR: '€', IT: '€', ES: '€', PT: '€', IE: '€', FI: '€', SK: '€',
    PL: 'zł', CZ: 'Kč', GB: '£', CH: 'CHF', SE: 'kr', NO: 'kr', DK: 'kr', HU: 'Ft', RO: 'lei', BG: 'лв',
  };
  return map[countryCode] || '€';
}

// Rating
export function formatRating(rating: number): string {
  return rating.toFixed(1);
}

export function getRatingStars(rating: number): string {
  const fullStars = Math.floor(rating);
  const hasHalfStar = rating % 1 >= 0.5;
  return '★'.repeat(fullStars) + (hasHalfStar ? '½' : '') + '☆'.repeat(5 - fullStars - (hasHalfStar ? 1 : 0));
}

// Text utilities
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Fuzzy search - matches partial words and typos
export function fuzzyMatch(text: string, query: string): boolean {
  if (!query || !text) return true;

  const normalizedText = text.toLowerCase().trim();
  const normalizedQuery = query.toLowerCase().trim();

  // Direct contains
  if (normalizedText.includes(normalizedQuery)) return true;

  // Match each word
  const queryWords = normalizedQuery.split(/\s+/);
  return queryWords.every(word => {
    // Direct word match
    if (normalizedText.includes(word)) return true;

    // Fuzzy character match (allows 1-2 typos for words > 3 chars)
    if (word.length > 3) {
      const textWords = normalizedText.split(/\s+/);
      return textWords.some(textWord => {
        const distance = levenshteinDistance(word, textWord);
        return distance <= Math.floor(word.length / 3);
      });
    }

    return false;
  });
}

// Levenshtein distance for fuzzy matching
function levenshteinDistance(a: string, b: string): number {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const matrix: number[][] = [];

  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }

  return matrix[b.length][a.length];
}

// Validation
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidPhone(phone: string): boolean {
  return /^\+?[\d\s-]{10,}$/.test(phone);
}

// URL utilities
export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function getAvatarUrl(avatarUrl: string | null, name: string): string {
  if (avatarUrl) return avatarUrl;
  // Placeholder avatar with initials
  const initials = getInitials(name || 'U');
  return `https://ui-avatars.com/api/?name=${initials}&background=0057b7&color=fff`;
}

// Status colors
export const statusColors: Record<string, string> = {
  open: 'bg-green-100 text-green-800',
  in_progress: 'bg-yellow-100 text-yellow-800',
  completed: 'bg-blue-100 text-blue-800',
  cancelled: 'bg-red-100 text-red-800',
};

export const statusLabels: Record<string, Record<string, string>> = {
  uk: {
    open: 'Відкрита',
    in_progress: 'В роботі',
    completed: 'Завершена',
    cancelled: 'Скасована',
  },
  ru: {
    open: 'Открыта',
    in_progress: 'В работе',
    completed: 'Завершена',
    cancelled: 'Отменена',
  },
  de: {
    open: 'Offen',
    in_progress: 'In Bearbeitung',
    completed: 'Abgeschlossen',
    cancelled: 'Storniert',
  },
};

// Category name translation
export function getCategoryName(category: any, language: string): string {
  const key = `name_${language}` as string;
  return category?.[key] || category?.name_en || category?.name_uk || '';
}

// Category icons (emoji)
export const categoryIcons: Record<string, string> = {
  repair: '🔧',
  plumber: '🚿',
  electrician: '⚡',
  painter: '🎨',
  moving: '🚚',
  cleaning: '🧹',
  beauty: '💅',
  translation: '🌐',
  it: '💻',
  childcare: '👶',
  legal: '⚖️',
  auto: '🚗',
  tutoring: '📚',
};

// Category images (photo paths)
export const categoryImages: Record<string, string> = {
  repair: '/images/categories/repair.jpg',
  plumber: '/images/categories/plumber.jpg',
  electrician: '/images/categories/electrician.jpg',
  painter: '/images/categories/painter.jpg',
  moving: '/images/categories/moving.jpg',
  cleaning: '/images/categories/cleaning.jpg',
  beauty: '/images/categories/beauty.jpg',
  translation: '/images/categories/translation.jpg',
  it: '/images/categories/it.jpg',
  childcare: '/images/categories/childcare.jpg',
  legal: '/images/categories/legal.jpg',
  auto: '/images/categories/auto.jpg',
  tutoring: '/images/categories/tutoring.jpg',
  default: '/images/categories/default.jpg',
};

/**
 * Build grouped category options for Select component.
 * Parent categories show as "── Group Name ──" dividers,
 * subcategories show with icon prefix and are selectable.
 * Categories without parent_id that also have no children are shown at top level.
 */
export function buildCategoryOptions(
  categories: any[],
  language: string,
  opts?: { includeEmpty?: boolean; emptyLabel?: string }
): { value: string; label: string }[] {
  const result: { value: string; label: string }[] = [];

  if (opts?.includeEmpty) {
    result.push({ value: '', label: opts.emptyLabel || '' });
  }

  // Separate parents (no parent_id) and children (have parent_id)
  const parents = categories.filter((c) => !c.parent_id).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  const childrenMap = new Map<number, any[]>();

  for (const cat of categories) {
    if (cat.parent_id) {
      const arr = childrenMap.get(cat.parent_id) || [];
      arr.push(cat);
      childrenMap.set(cat.parent_id, arr);
    }
  }

  for (const parent of parents) {
    const children = (childrenMap.get(parent.id) || []).sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0));
    if (children.length > 0) {
      // Group header (non-selectable, value is prefixed to avoid collision)
      result.push({
        value: `__group_${parent.id}`,
        label: `── ${getCategoryName(parent, language)} ──`,
      });
      for (const child of children) {
        result.push({
          value: child.id.toString(),
          label: `${child.icon || ''} ${getCategoryName(child, language)}`.trim(),
        });
      }
    } else {
      // Standalone parent (no children) — selectable
      result.push({
        value: parent.id.toString(),
        label: `${parent.icon || ''} ${getCategoryName(parent, language)}`.trim(),
      });
    }
  }

  return result;
}
