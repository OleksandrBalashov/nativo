import {
  cn,
  formatPrice,
  formatPriceRange,
  formatRating,
  getRatingStars,
  truncate,
  slugify,
  fuzzyMatch,
  isValidEmail,
  isValidPhone,
  getInitials,
  getAvatarUrl,
  formatDate,
  formatDateTime,
  formatRelativeTime,
  statusColors,
  statusLabels,
  getCategoryName,
  buildCategoryOptions,
  getCurrencySymbol,
} from '@/lib/utils';

describe('cn (class name merge)', () => {
  it('merges class names', () => {
    expect(cn('foo', 'bar')).toBe('foo bar');
  });

  it('handles conditional classes', () => {
    expect(cn('base', false && 'hidden', 'visible')).toBe('base visible');
  });

  it('merges tailwind conflicts', () => {
    expect(cn('px-4', 'px-6')).toBe('px-6');
  });
});

describe('formatPrice', () => {
  it('formats price with default currency', () => {
    expect(formatPrice(100)).toContain('100');
    expect(formatPrice(100)).toContain('€');
  });

  it('formats large numbers with locale separators', () => {
    const result = formatPrice(1500);
    expect(result).toContain('€');
  });
});

describe('formatPriceRange', () => {
  it('formats range with both from and to', () => {
    expect(formatPriceRange(50, 100)).toBe('50-100€');
  });

  it('formats range with only from', () => {
    expect(formatPriceRange(50)).toBe('від 50€');
  });

  it('returns default when no prices', () => {
    expect(formatPriceRange()).toBe('За домовленістю');
  });

  it('includes unit label', () => {
    expect(formatPriceRange(50, 100, 'hour')).toBe('50-100€/год');
  });

  it('handles sqm unit', () => {
    expect(formatPriceRange(10, 20, 'sqm')).toBe('10-20€/м²');
  });

  it('handles piece unit', () => {
    expect(formatPriceRange(5, undefined, 'piece')).toBe('від 5€/шт');
  });
});

describe('formatRating', () => {
  it('formats rating to one decimal', () => {
    expect(formatRating(4.5)).toBe('4.5');
    expect(formatRating(5)).toBe('5.0');
    expect(formatRating(3.14)).toBe('3.1');
  });
});

describe('getRatingStars', () => {
  it('returns correct stars for full rating', () => {
    expect(getRatingStars(5)).toBe('★★★★★');
  });

  it('returns correct stars for zero rating', () => {
    expect(getRatingStars(0)).toBe('☆☆☆☆☆');
  });

  it('returns correct stars with half', () => {
    expect(getRatingStars(3.5)).toBe('★★★½☆');
  });

  it('rounds down partial stars below 0.5', () => {
    expect(getRatingStars(3.3)).toBe('★★★☆☆');
  });
});

describe('truncate', () => {
  it('does not truncate short text', () => {
    expect(truncate('hello', 10)).toBe('hello');
  });

  it('truncates long text with ellipsis', () => {
    expect(truncate('this is a very long text', 10)).toBe('this is...');
  });

  it('handles exact length', () => {
    expect(truncate('hello', 5)).toBe('hello');
  });
});

describe('slugify', () => {
  it('converts text to slug', () => {
    expect(slugify('Hello World')).toBe('hello-world');
  });

  it('removes special characters', () => {
    expect(slugify('Hello! World?')).toBe('hello-world');
  });

  it('handles multiple spaces', () => {
    expect(slugify('hello   world')).toBe('hello-world');
  });

  it('trims dashes', () => {
    expect(slugify('-hello-')).toBe('hello');
  });
});

describe('fuzzyMatch', () => {
  it('matches exact text', () => {
    expect(fuzzyMatch('Hello World', 'hello')).toBe(true);
  });

  it('matches partial text', () => {
    expect(fuzzyMatch('Сантехнік в Берліні', 'сантехнік')).toBe(true);
  });

  it('returns true for empty query', () => {
    expect(fuzzyMatch('anything', '')).toBe(true);
  });

  it('handles case insensitive', () => {
    expect(fuzzyMatch('HELLO', 'hello')).toBe(true);
  });

  it('does not match completely different text', () => {
    expect(fuzzyMatch('cat', 'xyz')).toBe(false);
  });

  it('matches with small typos for long words', () => {
    expect(fuzzyMatch('electrician service', 'electrican')).toBe(true);
  });
});

describe('isValidEmail', () => {
  it('validates correct emails', () => {
    expect(isValidEmail('test@example.com')).toBe(true);
    expect(isValidEmail('user.name@domain.co')).toBe(true);
  });

  it('rejects invalid emails', () => {
    expect(isValidEmail('not-email')).toBe(false);
    expect(isValidEmail('missing@')).toBe(false);
    expect(isValidEmail('@domain.com')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });
});

describe('isValidPhone', () => {
  it('validates correct phone numbers', () => {
    expect(isValidPhone('+49 176 1234 5678')).toBe(true);
    expect(isValidPhone('+380501234567')).toBe(true);
  });

  it('rejects short numbers', () => {
    expect(isValidPhone('12345')).toBe(false);
  });
});

describe('getInitials', () => {
  it('returns initials from full name', () => {
    expect(getInitials('John Doe')).toBe('JD');
  });

  it('handles single name', () => {
    expect(getInitials('John')).toBe('J');
  });

  it('limits to 2 characters', () => {
    expect(getInitials('John Michael Doe')).toBe('JM');
  });
});

describe('formatDate', () => {
  it('formats date correctly', () => {
    expect(formatDate('2024-03-15')).toBe('15.03.2024');
  });

  it('returns empty for null', () => {
    expect(formatDate(null)).toBe('');
  });

  it('returns empty for undefined', () => {
    expect(formatDate(undefined)).toBe('');
  });

  it('returns empty for invalid date', () => {
    expect(formatDate('not-a-date')).toBe('');
  });
});

describe('formatDateTime', () => {
  it('formats date with time', () => {
    const result = formatDateTime('2024-03-15T14:30:00Z');
    expect(result).toContain('15.03.2024');
  });

  it('returns empty for null', () => {
    expect(formatDateTime(null)).toBe('');
  });
});

describe('formatRelativeTime', () => {
  it('returns empty for null', () => {
    expect(formatRelativeTime(null)).toBe('');
  });

  it('returns non-empty for recent date', () => {
    const recentDate = new Date(Date.now() - 60000).toISOString();
    expect(formatRelativeTime(recentDate)).not.toBe('');
  });

  it('returns empty for invalid date', () => {
    expect(formatRelativeTime('invalid')).toBe('');
  });
});

describe('statusColors', () => {
  it('has all expected statuses', () => {
    expect(statusColors.open).toBeDefined();
    expect(statusColors.in_progress).toBeDefined();
    expect(statusColors.completed).toBeDefined();
    expect(statusColors.cancelled).toBeDefined();
  });
});

describe('statusLabels', () => {
  it('has Ukrainian labels', () => {
    expect(statusLabels.uk.open).toBe('Відкрита');
    expect(statusLabels.uk.completed).toBe('Завершена');
  });

  it('has Russian labels', () => {
    expect(statusLabels.ru.open).toBe('Открыта');
  });

  it('has German labels', () => {
    expect(statusLabels.de.open).toBe('Offen');
  });
});

describe('getAvatarUrl', () => {
  it('returns existing avatar url when provided', () => {
    const url = 'https://example.com/avatar.jpg';
    expect(getAvatarUrl(url, 'John Doe')).toBe(url);
  });

  it('generates placeholder url when avatar is null', () => {
    const result = getAvatarUrl(null, 'John Doe');
    expect(result).toContain('ui-avatars.com');
    expect(result).toContain('JD');
  });

  it('generates placeholder with initials in uppercase', () => {
    const result = getAvatarUrl(null, 'alice bob');
    expect(result).toContain('AB');
  });

  it('handles empty name gracefully', () => {
    const result = getAvatarUrl(null, '');
    expect(result).toContain('ui-avatars.com');
  });

  it('uses default "U" for null name', () => {
    const result = getAvatarUrl(null, '');
    expect(result).toContain('U');
  });
});

describe('getCategoryName', () => {
  it('returns category name in requested language', () => {
    const category = {
      name_uk: 'Сантехнік',
      name_ru: 'Сантехник',
      name_de: 'Klempner',
      name_en: 'Plumber',
    };
    expect(getCategoryName(category, 'uk')).toBe('Сантехнік');
    expect(getCategoryName(category, 'ru')).toBe('Сантехник');
    expect(getCategoryName(category, 'de')).toBe('Klempner');
    expect(getCategoryName(category, 'en')).toBe('Plumber');
  });

  it('falls back to Ukrainian if requested language not found', () => {
    const category = {
      name_uk: 'Сантехнік',
    };
    expect(getCategoryName(category, 'fr')).toBe('Сантехнік');
  });

  it('returns empty string for undefined category', () => {
    expect(getCategoryName(undefined, 'uk')).toBe('');
  });

  it('returns empty string for null category', () => {
    expect(getCategoryName(null, 'uk')).toBe('');
  });
});

describe('buildCategoryOptions', () => {
  it('builds options from flat categories list', () => {
    const categories = [
      { id: 1, name_uk: 'Ремонт', name_en: 'Repair', slug: 'repair', icon: '🔧', sort_order: 1 },
      { id: 2, name_uk: 'Краса', name_en: 'Beauty', slug: 'beauty', icon: '💅', sort_order: 2 },
    ];
    const options = buildCategoryOptions(categories, 'uk');
    expect(options.length).toBe(2);
    expect(options[0].value).toBe('1');
    expect(options[0].label).toContain('Ремонт');
  });

  it('groups categories with parent_id', () => {
    const categories = [
      { id: 1, name_uk: 'Ремонт', slug: 'repair', sort_order: 1 },
      { id: 2, name_uk: 'Сантехнік', slug: 'plumber', parent_id: 1, icon: '🚿', sort_order: 1 },
      { id: 3, name_uk: 'Електрик', slug: 'electrician', parent_id: 1, icon: '⚡', sort_order: 2 },
    ];
    const options = buildCategoryOptions(categories, 'uk');

    // Should have: group header + 2 children = 3 items
    expect(options.length).toBe(3);
    expect(options[0].label).toContain('── Ремонт ──');
    expect(options[0].value).toBe('__group_1');
    expect(options[1].value).toBe('2');
    expect(options[1].label).toContain('Сантехнік');
  });

  it('includes empty option when requested', () => {
    const categories = [
      { id: 1, name_uk: 'Ремонт', slug: 'repair' },
    ];
    const options = buildCategoryOptions(categories, 'uk', {
      includeEmpty: true,
      emptyLabel: 'Всі категорії',
    });
    expect(options[0].value).toBe('');
    expect(options[0].label).toBe('Всі категорії');
  });

  it('respects sort_order', () => {
    const categories = [
      { id: 2, name_uk: 'Краса', slug: 'beauty', sort_order: 2 },
      { id: 1, name_uk: 'Ремонт', slug: 'repair', sort_order: 1 },
    ];
    const options = buildCategoryOptions(categories, 'uk');
    expect(options[0].label).toContain('Ремонт');
    expect(options[1].label).toContain('Краса');
  });

  it('includes icon in label', () => {
    const categories = [
      { id: 1, name_uk: 'Ремонт', slug: 'repair', icon: '🔧' },
    ];
    const options = buildCategoryOptions(categories, 'uk');
    expect(options[0].label).toContain('🔧');
  });

  it('handles categories without icons', () => {
    const categories = [
      { id: 1, name_uk: 'Ремонт', slug: 'repair' },
    ];
    const options = buildCategoryOptions(categories, 'uk');
    expect(options[0].label).toBe('Ремонт');
  });

  it('uses correct language for labels', () => {
    const categories = [
      { id: 1, name_uk: 'Ремонт', name_de: 'Reparatur', slug: 'repair' },
    ];
    const optionsUk = buildCategoryOptions(categories, 'uk');
    const optionsDe = buildCategoryOptions(categories, 'de');
    expect(optionsUk[0].label).toBe('Ремонт');
    expect(optionsDe[0].label).toBe('Reparatur');
  });
});

describe('getCurrencySymbol', () => {
  it('returns Euro for Germany', () => {
    expect(getCurrencySymbol('DE')).toBe('€');
  });

  it('returns Euro for Austria', () => {
    expect(getCurrencySymbol('AT')).toBe('€');
  });

  it('returns Złoty for Poland', () => {
    expect(getCurrencySymbol('PL')).toBe('zł');
  });

  it('returns Crown for Czech Republic', () => {
    expect(getCurrencySymbol('CZ')).toBe('Kč');
  });

  it('returns Pound for UK', () => {
    expect(getCurrencySymbol('GB')).toBe('£');
  });

  it('returns CHF for Switzerland', () => {
    expect(getCurrencySymbol('CH')).toBe('CHF');
  });

  it('returns Euro as default for unknown country', () => {
    expect(getCurrencySymbol('XX')).toBe('€');
  });

  it('handles multiple eurozone countries', () => {
    expect(getCurrencySymbol('FR')).toBe('€');
    expect(getCurrencySymbol('IT')).toBe('€');
    expect(getCurrencySymbol('ES')).toBe('€');
    expect(getCurrencySymbol('NL')).toBe('€');
  });
});

describe('edge cases and error handling', () => {
  it('formatPrice handles zero', () => {
    expect(formatPrice(0)).toContain('0');
  });

  it('formatPrice handles negative numbers', () => {
    expect(formatPrice(-100)).toContain('-100');
  });

  it('formatPriceRange handles zero values', () => {
    // Zero is treated as falsy, so returns default "За домовленістю"
    expect(formatPriceRange(0, 0)).toBe('За домовленістю');
  });

  it('truncate handles empty string', () => {
    expect(truncate('', 10)).toBe('');
  });

  it('slugify handles empty string', () => {
    expect(slugify('')).toBe('');
  });

  it('getInitials handles empty string', () => {
    expect(getInitials('')).toBe('');
  });

  it('fuzzyMatch handles empty text', () => {
    expect(fuzzyMatch('', 'query')).toBe(true);
  });
});
