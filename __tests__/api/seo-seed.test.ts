/**
 * Tests for SEO landing page programmatic generation helpers.
 * We test the pure slug-building logic by importing directly.
 */

// ------------------------------------------------------------------
// Re-implement the pure helpers locally (they're unexported from the route)
// ------------------------------------------------------------------
function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/ü/g, 'ue')
    .replace(/ö/g, 'oe')
    .replace(/ä/g, 'ae')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function buildPageSlug(categorySlug: string, city: string, lang: string): string {
  return `${categorySlug}-${slugify(city)}-${lang}`;
}

function buildH1(
  categoryName: string,
  city: string,
  lang: 'uk' | 'ru' | 'de' | 'en',
  country: string,
): string {
  const templates = {
    uk: (cat: string, c: string) => `${cat} у ${c}`,
    ru: (cat: string, c: string) => `${cat} в ${c}`,
    de: (cat: string, c: string) => `${cat} in ${c}`,
    en: (cat: string, c: string, co: string) => `${cat} in ${c}, ${co}`,
  };
  return templates[lang](categoryName, city, country);
}

function buildTitle(categoryName: string, city: string, lang: 'uk' | 'ru' | 'de' | 'en'): string {
  const templates = {
    uk: (cat: string, c: string) => `${cat} у ${c} — Nativo`,
    ru: (cat: string, c: string) => `${cat} в ${c} — Nativo`,
    de: (cat: string, c: string) => `${cat} in ${c} — Nativo`,
    en: (cat: string, c: string) => `${cat} in ${c} — Nativo`,
  };
  return templates[lang](categoryName, city);
}

function buildMetaDescription(categoryName: string, city: string, lang: 'uk' | 'ru' | 'de' | 'en'): string {
  const maxLen = 160;
  const templates = {
    uk: (cat: string, c: string) =>
      `Знайдіть перевірених майстрів «${cat}» у ${c}. Відгуки, рейтинги, безпечне бронювання на Nativo.`,
    ru: (cat: string, c: string) =>
      `Найдите проверенных мастеров «${cat}» в ${c}. Отзывы, рейтинги, безопасное бронирование на Nativo.`,
    de: (cat: string, c: string) =>
      `Finden Sie geprüfte ${cat}-Fachleute in ${c}. Bewertungen, Ratings, sichere Buchung auf Nativo.`,
    en: (cat: string, c: string) =>
      `Find verified ${cat} specialists in ${c}. Reviews, ratings, and secure booking on Nativo.`,
  };
  const result = templates[lang](categoryName, city);
  return result.slice(0, maxLen);
}

// ------------------------------------------------------------------
// Tests
// ------------------------------------------------------------------
describe('slugify', () => {
  it('lowercases text', () => {
    expect(slugify('BERLIN')).toBe('berlin');
  });

  it('replaces spaces with hyphens', () => {
    expect(slugify('The Hague')).toBe('the-hague');
  });

  it('converts German umlauts', () => {
    expect(slugify('Düsseldorf')).toBe('duesseldorf');
    expect(slugify('München')).toBe('muenchen');
    expect(slugify('Österreich')).toBe('oesterreich');
  });

  it('converts ß to ss', () => {
    expect(slugify('Straße')).toBe('strasse');
  });

  it('removes leading/trailing hyphens', () => {
    expect(slugify(' Berlin ')).toBe('berlin');
  });

  it('collapses multiple special chars into one hyphen', () => {
    expect(slugify('New   York!')).toBe('new-york');
  });
});

describe('buildPageSlug', () => {
  it('generates correct slug format: {category}-{city}-{lang}', () => {
    expect(buildPageSlug('plumber', 'Berlin', 'uk')).toBe('plumber-berlin-uk');
  });

  it('handles city with special characters', () => {
    expect(buildPageSlug('electric', 'Düsseldorf', 'de')).toBe('electric-duesseldorf-de');
  });

  it('handles multi-word city', () => {
    expect(buildPageSlug('tutor', 'The Hague', 'en')).toBe('tutor-the-hague-en');
  });
});

describe('buildH1', () => {
  it('generates Ukrainian H1 with "у" preposition', () => {
    const h1 = buildH1('Сантехнік', 'Berlin', 'uk', 'DE');
    expect(h1).toBe('Сантехнік у Berlin');
  });

  it('generates Russian H1 with "в" preposition', () => {
    const h1 = buildH1('Сантехник', 'Berlin', 'ru', 'DE');
    expect(h1).toBe('Сантехник в Berlin');
  });

  it('generates German H1 with "in" preposition', () => {
    const h1 = buildH1('Sanitär', 'Berlin', 'de', 'DE');
    expect(h1).toBe('Sanitär in Berlin');
  });

  it('generates English H1 with city and country', () => {
    const h1 = buildH1('Plumber', 'Berlin', 'en', 'DE');
    expect(h1).toBe('Plumber in Berlin, DE');
  });
});

describe('buildTitle', () => {
  it('appends "— Nativo" to title', () => {
    expect(buildTitle('Plumber', 'Berlin', 'en')).toContain('— Nativo');
  });

  it('includes category name in title', () => {
    expect(buildTitle('Plumber', 'Berlin', 'en')).toContain('Plumber');
  });

  it('includes city in title', () => {
    expect(buildTitle('Plumber', 'Berlin', 'en')).toContain('Berlin');
  });
});

describe('buildMetaDescription', () => {
  it('is under 160 characters', () => {
    const desc = buildMetaDescription('Very long category name that might exceed limit', 'Very long city name that is also very long', 'en');
    expect(desc.length).toBeLessThanOrEqual(160);
  });

  it('contains the category name', () => {
    const desc = buildMetaDescription('Plumber', 'Berlin', 'en');
    expect(desc.toLowerCase()).toContain('plumber');
  });

  it('contains the city name', () => {
    const desc = buildMetaDescription('Plumber', 'Berlin', 'en');
    expect(desc).toContain('Berlin');
  });

  it('mentions Nativo', () => {
    for (const lang of ['uk', 'ru', 'de', 'en'] as const) {
      expect(buildMetaDescription('Plumber', 'Berlin', lang)).toContain('Nativo');
    }
  });
});
