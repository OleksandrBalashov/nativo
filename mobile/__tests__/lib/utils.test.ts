import {
  formatPriceRange,
  getCategoryName,
  formatRelativeTime,
  formatPrice,
  formatDate,
  formatDateTime,
  formatTime,
  formatRating,
  truncate,
  getInitials,
  getAvatarUrl,
  isValidEmail,
  isValidPhone,
  statusColors,
  bookingStatusColors,
  statusLabels,
  categoryIcons,
} from '@/lib/utils';

// ---------------------------------------------------------------------------
// formatPriceRange
// ---------------------------------------------------------------------------
describe('formatPriceRange', () => {
  it('returns range string when both from and to are provided', () => {
    expect(formatPriceRange(20, 50, 'hour', 'uk')).toBe('20-50€/год');
    expect(formatPriceRange(20, 50, 'hour', 'en')).toBe('20-50€/hr');
    expect(formatPriceRange(20, 50, 'hour', 'de')).toBe('20-50€/Std');
    expect(formatPriceRange(20, 50, 'hour', 'ru')).toBe('20-50€/час');
  });

  it('returns "from" string when only from is provided', () => {
    expect(formatPriceRange(20, undefined, 'hour', 'uk')).toBe('від 20€/год');
    expect(formatPriceRange(20, null, 'hour', 'en')).toBe('from 20€/hr');
    expect(formatPriceRange(20, undefined, 'hour', 'de')).toBe('ab 20€/Std');
    expect(formatPriceRange(20, undefined, 'hour', 'ru')).toBe('от 20€/час');
  });

  it('returns negotiable when neither from nor to is provided', () => {
    expect(formatPriceRange(undefined, undefined, undefined, 'uk')).toBe('Договірна');
    expect(formatPriceRange(null, null, undefined, 'en')).toBe('Negotiable');
    expect(formatPriceRange(undefined, undefined, undefined, 'de')).toBe('Verhandlungsbasis');
    expect(formatPriceRange(undefined, undefined, undefined, 'ru')).toBe('Договорная');
  });

  it('handles project unit (empty suffix)', () => {
    expect(formatPriceRange(100, 500, 'project', 'en')).toBe('100-500€');
  });

  it('handles sqm and piece units', () => {
    expect(formatPriceRange(10, 30, 'sqm', 'en')).toBe('10-30€/m²');
    expect(formatPriceRange(5, 15, 'piece', 'en')).toBe('5-15€/pc');
  });

  it('falls back to uk labels when language is unknown', () => {
    expect(formatPriceRange(undefined, undefined, undefined, 'xyz')).toBe('Договірна');
    expect(formatPriceRange(10, undefined, 'hour', 'xyz')).toBe('від 10€/год');
  });

  it('defaults to uk language when none specified', () => {
    expect(formatPriceRange(20, 50, 'hour')).toBe('20-50€/год');
  });
});

// ---------------------------------------------------------------------------
// getCategoryName
// ---------------------------------------------------------------------------
describe('getCategoryName', () => {
  const category = {
    name_uk: 'Ремонт',
    name_en: 'Repair',
    name_de: 'Reparatur',
    name_ru: 'Ремонт',
  };

  it('returns the name for the given language', () => {
    expect(getCategoryName(category, 'en')).toBe('Repair');
    expect(getCategoryName(category, 'de')).toBe('Reparatur');
    expect(getCategoryName(category, 'uk')).toBe('Ремонт');
    expect(getCategoryName(category, 'ru')).toBe('Ремонт');
  });

  it('falls back to name_uk when requested language is missing', () => {
    const partialCategory = { name_uk: 'Ремонт' };
    expect(getCategoryName(partialCategory, 'fr')).toBe('Ремонт');
  });

  it('returns empty string for null/undefined category', () => {
    expect(getCategoryName(null, 'en')).toBe('');
    expect(getCategoryName(undefined, 'en')).toBe('');
  });

  it('returns empty string when no matching key exists', () => {
    expect(getCategoryName({}, 'en')).toBe('');
  });
});

// ---------------------------------------------------------------------------
// formatRelativeTime
// ---------------------------------------------------------------------------
describe('formatRelativeTime', () => {
  it('returns empty string for null/undefined', () => {
    expect(formatRelativeTime(null)).toBe('');
    expect(formatRelativeTime(undefined)).toBe('');
  });

  it('returns empty string for invalid date', () => {
    expect(formatRelativeTime('not-a-date')).toBe('');
  });

  it('returns a non-empty relative time string for a valid date', () => {
    const oneHourAgo = new Date(Date.now() - 3600 * 1000).toISOString();
    const result = formatRelativeTime(oneHourAgo, 'en');
    expect(result).toBeTruthy();
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
  });

  it('accepts Date objects', () => {
    const date = new Date(Date.now() - 86400 * 1000); // 1 day ago
    const result = formatRelativeTime(date, 'en');
    expect(result).toBeTruthy();
    expect(result).toContain('ago');
  });

  it('uses addSuffix (returns string containing "ago" or locale equivalent)', () => {
    const recent = new Date(Date.now() - 60000).toISOString();
    const result = formatRelativeTime(recent, 'en');
    expect(result).toContain('ago');
  });
});

// ---------------------------------------------------------------------------
// formatPrice
// ---------------------------------------------------------------------------
describe('formatPrice', () => {
  it('formats integer prices without decimals', () => {
    expect(formatPrice(100)).toBe('100€');
    expect(formatPrice(0)).toBe('0€');
  });

  it('formats decimal prices with comma separator', () => {
    expect(formatPrice(19.99)).toBe('19,99€');
    expect(formatPrice(0.5)).toBe('0,50€');
  });

  it('adds thousand separators for large numbers', () => {
    expect(formatPrice(1000)).toBe('1.000€');
    expect(formatPrice(1000000)).toBe('1.000.000€');
  });

  it('uses custom currency symbol', () => {
    expect(formatPrice(50, '$')).toBe('50$');
    expect(formatPrice(50, 'zł')).toBe('50zł');
  });
});

// ---------------------------------------------------------------------------
// formatDate
// ---------------------------------------------------------------------------
describe('formatDate', () => {
  it('returns empty string for null/undefined', () => {
    expect(formatDate(null)).toBe('');
    expect(formatDate(undefined)).toBe('');
  });

  it('returns empty string for invalid date', () => {
    expect(formatDate('nope')).toBe('');
  });

  it('formats a valid date in dd.MM.yyyy format', () => {
    // Use a date that is unambiguous
    const result = formatDate('2024-03-15T12:00:00Z');
    expect(result).toMatch(/^\d{2}\.\d{2}\.\d{4}$/);
    expect(result).toContain('2024');
  });
});

// ---------------------------------------------------------------------------
// formatDateTime
// ---------------------------------------------------------------------------
describe('formatDateTime', () => {
  it('returns empty string for null/undefined', () => {
    expect(formatDateTime(null)).toBe('');
    expect(formatDateTime(undefined)).toBe('');
  });

  it('formats a valid date-time in dd.MM.yyyy HH:mm format', () => {
    const result = formatDateTime('2024-06-01T14:30:00Z');
    expect(result).toMatch(/^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/);
  });
});

// ---------------------------------------------------------------------------
// formatTime
// ---------------------------------------------------------------------------
describe('formatTime', () => {
  it('formats time as HH:mm', () => {
    // Create a date at a known local time
    const d = new Date(2024, 0, 1, 9, 5);
    expect(formatTime(d)).toBe('09:05');
  });
});

// ---------------------------------------------------------------------------
// formatRating
// ---------------------------------------------------------------------------
describe('formatRating', () => {
  it('formats to one decimal place', () => {
    expect(formatRating(4)).toBe('4.0');
    expect(formatRating(4.5)).toBe('4.5');
    expect(formatRating(3.14159)).toBe('3.1');
  });
});

// ---------------------------------------------------------------------------
// truncate
// ---------------------------------------------------------------------------
describe('truncate', () => {
  it('does not truncate text within limit', () => {
    expect(truncate('hello', 10)).toBe('hello');
  });

  it('truncates text longer than limit with ellipsis', () => {
    expect(truncate('hello world this is long', 10)).toBe('hello w...');
  });

  it('handles exact length', () => {
    expect(truncate('12345', 5)).toBe('12345');
  });
});

// ---------------------------------------------------------------------------
// getInitials
// ---------------------------------------------------------------------------
describe('getInitials', () => {
  it('returns initials from a full name', () => {
    expect(getInitials('John Doe')).toBe('JD');
  });

  it('returns at most 2 characters', () => {
    expect(getInitials('John Middle Doe')).toBe('JM');
  });

  it('handles single name', () => {
    expect(getInitials('John')).toBe('J');
  });

  it('uppercases the result', () => {
    expect(getInitials('john doe')).toBe('JD');
  });
});

// ---------------------------------------------------------------------------
// getAvatarUrl
// ---------------------------------------------------------------------------
describe('getAvatarUrl', () => {
  it('returns the avatar URL when provided', () => {
    expect(getAvatarUrl('https://example.com/avatar.jpg', 'John')).toBe(
      'https://example.com/avatar.jpg'
    );
  });

  it('generates a fallback URL from initials', () => {
    const result = getAvatarUrl(null, 'John Doe');
    expect(result).toContain('ui-avatars.com');
    expect(result).toContain('JD');
  });

  it('handles empty name gracefully', () => {
    const result = getAvatarUrl(null, '');
    expect(result).toContain('ui-avatars.com');
    expect(result).toContain('U');
  });
});

// ---------------------------------------------------------------------------
// isValidEmail
// ---------------------------------------------------------------------------
describe('isValidEmail', () => {
  it('accepts valid emails', () => {
    expect(isValidEmail('user@example.com')).toBe(true);
    expect(isValidEmail('test.name@domain.co.uk')).toBe(true);
  });

  it('rejects invalid emails', () => {
    expect(isValidEmail('')).toBe(false);
    expect(isValidEmail('no-at-sign')).toBe(false);
    expect(isValidEmail('@no-local.com')).toBe(false);
    expect(isValidEmail('no-domain@')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// isValidPhone
// ---------------------------------------------------------------------------
describe('isValidPhone', () => {
  it('accepts valid phone numbers', () => {
    expect(isValidPhone('+49 123 456 7890')).toBe(true);
    expect(isValidPhone('0123456789')).toBe(true);
    expect(isValidPhone('+380-67-123-4567')).toBe(true);
  });

  it('rejects invalid phone numbers', () => {
    expect(isValidPhone('')).toBe(false);
    expect(isValidPhone('123')).toBe(false);
    expect(isValidPhone('abcdefghij')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// statusColors / bookingStatusColors / statusLabels / categoryIcons
// ---------------------------------------------------------------------------
describe('statusColors', () => {
  it('has expected keys', () => {
    expect(statusColors).toHaveProperty('open');
    expect(statusColors).toHaveProperty('in_progress');
    expect(statusColors).toHaveProperty('completed');
    expect(statusColors).toHaveProperty('cancelled');
  });

  it('each status has bg and text colors', () => {
    Object.values(statusColors).forEach((val) => {
      expect(val).toHaveProperty('bg');
      expect(val).toHaveProperty('text');
      expect(val.bg).toMatch(/^#/);
      expect(val.text).toMatch(/^#/);
    });
  });
});

describe('bookingStatusColors', () => {
  it('has expected keys', () => {
    expect(bookingStatusColors).toHaveProperty('pending');
    expect(bookingStatusColors).toHaveProperty('confirmed');
    expect(bookingStatusColors).toHaveProperty('completed');
    expect(bookingStatusColors).toHaveProperty('cancelled');
  });
});

describe('statusLabels', () => {
  it('contains labels for all supported languages', () => {
    expect(statusLabels).toHaveProperty('uk');
    expect(statusLabels).toHaveProperty('ru');
    expect(statusLabels).toHaveProperty('de');
    expect(statusLabels).toHaveProperty('en');
  });

  it('each language has labels for every status', () => {
    const expectedKeys = ['open', 'in_progress', 'completed', 'cancelled'];
    Object.values(statusLabels).forEach((labels) => {
      expectedKeys.forEach((key) => {
        expect(labels).toHaveProperty(key);
        expect(typeof labels[key]).toBe('string');
      });
    });
  });
});

describe('categoryIcons', () => {
  it('has icon entries', () => {
    expect(Object.keys(categoryIcons).length).toBeGreaterThan(0);
  });

  it('all values are non-empty strings', () => {
    Object.values(categoryIcons).forEach((icon) => {
      expect(typeof icon).toBe('string');
      expect(icon.length).toBeGreaterThan(0);
    });
  });
});
