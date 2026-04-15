import { formatDistanceToNow, format } from 'date-fns';
import { uk, de, ru } from 'date-fns/locale';

const locales: Record<string, any> = { uk, de, ru, en: undefined };

export function formatRelativeTime(date: string | Date | null | undefined, locale: string = 'uk'): string {
  if (!date) return '';
  try {
    const dateObj = new Date(date);
    if (isNaN(dateObj.getTime())) return '';
    return formatDistanceToNow(dateObj, {
      addSuffix: true,
      locale: locales[locale],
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
    return format(dateObj, 'dd.MM.yyyy', { locale: locales[locale] });
  } catch {
    return '';
  }
}

export function formatDateTime(date: string | Date | null | undefined, locale: string = 'uk'): string {
  if (!date) return '';
  try {
    const dateObj = new Date(date);
    if (isNaN(dateObj.getTime())) return '';
    return format(dateObj, 'dd.MM.yyyy HH:mm', { locale: locales[locale] });
  } catch {
    return '';
  }
}

export function formatPrice(price: number, currency: string = '€'): string {
  const formatted = price % 1 === 0
    ? String(price).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
    : price.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${formatted}${currency}`;
}

export function formatTime(date: string | Date): string {
  const d = new Date(date);
  const h = d.getHours().toString().padStart(2, '0');
  const m = d.getMinutes().toString().padStart(2, '0');
  return `${h}:${m}`;
}

export function formatPriceRange(from?: number | null, to?: number | null, unit?: string, language: string = 'uk'): string {
  const unitLabels: Record<string, Record<string, string>> = {
    uk: { hour: '/год', project: '', sqm: '/м²', piece: '/шт' },
    ru: { hour: '/час', project: '', sqm: '/м²', piece: '/шт' },
    en: { hour: '/hr', project: '', sqm: '/m²', piece: '/pc' },
    de: { hour: '/Std', project: '', sqm: '/m²', piece: '/Stk' },
  };
  const fromLabel: Record<string, string> = { uk: 'від', ru: 'от', en: 'from', de: 'ab' };
  const negotiable: Record<string, string> = { uk: 'Договірна', ru: 'Договорная', en: 'Negotiable', de: 'Verhandlungsbasis' };

  const labels = unitLabels[language] || unitLabels.uk;
  const unitLabel = unit ? labels[unit] || '' : '';
  if (from && to) return `${from}-${to}€${unitLabel}`;
  if (from) return `${fromLabel[language] || fromLabel.uk} ${from}€${unitLabel}`;
  return negotiable[language] || negotiable.uk;
}

export function formatRating(rating: number): string {
  return rating.toFixed(1);
}

export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
}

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
  const initials = getInitials(name || 'U');
  return `https://ui-avatars.com/api/?name=${initials}&background=0057b7&color=fff`;
}

export const statusColors: Record<string, { bg: string; text: string }> = {
  open: { bg: '#dcfce7', text: '#166534' },
  in_progress: { bg: '#fef3c7', text: '#92400e' },
  completed: { bg: '#dbeafe', text: '#1e40af' },
  cancelled: { bg: '#fee2e2', text: '#991b1b' },
};

export const bookingStatusColors: Record<string, { bg: string; text: string }> = {
  pending: { bg: '#fef3c7', text: '#92400e' },
  confirmed: { bg: '#dcfce7', text: '#166534' },
  completed: { bg: '#dbeafe', text: '#1e40af' },
  cancelled: { bg: '#fee2e2', text: '#991b1b' },
};

export const statusLabels: Record<string, Record<string, string>> = {
  uk: { open: 'Відкрита', in_progress: 'В роботі', completed: 'Завершена', cancelled: 'Скасована' },
  ru: { open: 'Открыта', in_progress: 'В работе', completed: 'Завершена', cancelled: 'Отменена' },
  de: { open: 'Offen', in_progress: 'In Bearbeitung', completed: 'Abgeschlossen', cancelled: 'Storniert' },
  en: { open: 'Open', in_progress: 'In Progress', completed: 'Completed', cancelled: 'Cancelled' },
};

export const categoryIcons: Record<string, string> = {
  repair: '🔧',
  plumber: '🚿',
  electrician: '⚡',
  painter: '🎨',
  moving: '🚚',
  cleaning: '🧹',
  beauty: '💇',
  translation: '📄',
  it: '💻',
  childcare: '👶',
  legal: '⚖️',
  auto: '🚗',
  tutoring: '📚',
};

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidPhone(phone: string): boolean {
  return /^\+?[\d\s-]{10,}$/.test(phone);
}

export function getCategoryName(category: any, language: string): string {
  const key = `name_${language}` as string;
  return category?.[key] || category?.name_en || category?.name_uk || '';
}
