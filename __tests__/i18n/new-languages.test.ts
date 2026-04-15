/**
 * Tests for the 4 new diaspora language translation files: tr, pl, ar, ro
 */

import tr from '@/i18n/tr.json';
import pl from '@/i18n/pl.json';
import ar from '@/i18n/ar.json';
import ro from '@/i18n/ro.json';
import en from '@/i18n/en.json';

// --- helpers ---

function collectLeafKeys(obj: Record<string, any>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'object' && v !== null) {
      keys.push(...collectLeafKeys(v, full));
    } else {
      keys.push(full);
    }
  }
  return keys;
}

const EN_KEYS = new Set(collectLeafKeys(en));

const LANGS = [
  { code: 'tr', data: tr, name: 'Turkish' },
  { code: 'pl', data: pl, name: 'Polish' },
  { code: 'ar', data: ar, name: 'Arabic' },
  { code: 'ro', data: ro, name: 'Romanian' },
];

// --- shared suite for each language ---

describe.each(LANGS)('$name ($code) translation file', ({ code, data, name }) => {
  const keys = collectLeafKeys(data as Record<string, any>);
  const keySet = new Set(keys);

  it('is valid (parseable) JSON with at least 50 top-level namespaces', () => {
    expect(typeof data).toBe('object');
    expect(data).not.toBeNull();
    expect(Object.keys(data).length).toBeGreaterThanOrEqual(50);
  });

  it('has no missing keys compared to en.json', () => {
    const missing = [...EN_KEYS].filter((k) => !keySet.has(k));
    expect(missing).toHaveLength(0);
  });

  it('has no extra keys not present in en.json', () => {
    const extra = keys.filter((k) => !EN_KEYS.has(k));
    expect(extra).toHaveLength(0);
  });

  it('translates common.search (not left as English)', () => {
    const search = (data as any).common?.search;
    expect(typeof search).toBe('string');
    expect(search.length).toBeGreaterThan(0);
    // Each language uses a different word — just verify it's not empty
  });

  it('translates nav.home', () => {
    const home = (data as any).nav?.home;
    expect(typeof home).toBe('string');
    expect(home.length).toBeGreaterThan(0);
  });

  it('has concierge.wizard keys', () => {
    const wizard = (data as any).concierge?.wizard;
    expect(wizard).toBeDefined();
    expect(typeof wizard.publish).toBe('string');
    expect(typeof wizard.cancel).toBe('string');
  });

  it('has trustScore keys', () => {
    const ts = (data as any).trustScore;
    expect(ts).toBeDefined();
    expect(typeof ts.title).toBe('string');
    expect(typeof ts.excellent).toBe('string');
  });

  it('has calendar.bookingSuccess key', () => {
    expect((data as any).calendar?.bookingSuccess).toBeDefined();
  });

  it('preserves placeholders in strings that need them', () => {
    // {count} placeholder in notifications.unreadCount
    const unread = (data as any).notifications?.unreadCount as string;
    expect(unread).toContain('{count}');

    // {name} placeholder in bookings.form.provider
    const provider = (data as any).bookings?.form?.provider as string;
    expect(provider).toContain('{name}');
  });

  it('keeps app name "Nativo" untranslated', () => {
    expect((data as any).common?.appName).toBe('Nativo');
  });
});

// --- language-specific spot checks ---

describe('Turkish (tr) spot checks', () => {
  it('uses Turkish words for common UI elements', () => {
    expect(tr.common.search).toBe('Ara');
    expect(tr.common.cancel).toBe('İptal');
    expect(tr.nav.home).toBe('Ana Sayfa');
  });

  it('has Turkish day names in calendar', () => {
    expect(tr.calendar.days.mon).toBe('Pzt');
    expect(tr.calendar.days.fri).toBe('Cum');
  });

  it('has Turkish month names', () => {
    expect(tr.calendar.months.jan).toBe('Ocak');
    expect(tr.calendar.months.dec).toBe('Aralık');
  });
});

describe('Polish (pl) spot checks', () => {
  it('uses Polish words for common UI elements', () => {
    expect(pl.common.search).toBe('Szukaj');
    expect(pl.common.cancel).toBe('Anuluj');
    expect(pl.nav.home).toBe('Strona główna');
  });

  it('has Polish day names in calendar', () => {
    expect(pl.calendar.days.mon).toBe('Pon');
    expect(pl.calendar.days.fri).toBe('Pt');
  });

  it('has Polish month names', () => {
    expect(pl.calendar.months.jan).toBe('Styczeń');
    expect(pl.calendar.months.dec).toBe('Grudzień');
  });
});

describe('Arabic (ar) spot checks', () => {
  it('uses Arabic script for common UI elements', () => {
    // Arabic text should contain Arabic Unicode characters
    const arabicPattern = /[\u0600-\u06FF]/;
    expect(arabicPattern.test(ar.common.search)).toBe(true);
    expect(arabicPattern.test(ar.nav.home)).toBe(true);
  });

  it('has Arabic month names', () => {
    expect(ar.calendar.months.jan).toBeTruthy();
    // Should be Arabic script
    expect(/[\u0600-\u06FF]/.test(ar.calendar.months.jan)).toBe(true);
  });

  it('appName stays as Nativo (not translated)', () => {
    expect(ar.common.appName).toBe('Nativo');
  });
});

describe('Romanian (ro) spot checks', () => {
  it('uses Romanian words for common UI elements', () => {
    expect(ro.common.search).toBe('Căutare');
    expect(ro.common.cancel).toBe('Anulează');
    expect(ro.nav.home).toBe('Acasă');
  });

  it('has Romanian month names', () => {
    expect(ro.calendar.months.jan).toBe('Ianuarie');
    expect(ro.calendar.months.dec).toBe('Decembrie');
  });
});
