import { detectCategoryFromText, detectCategoriesFromText } from '@/lib/category-detect';

describe('detectCategoryFromText', () => {
  it('detects plumber from Ukrainian text', () => {
    const result = detectCategoryFromText('потрібен сантехнік');
    expect(result).toBe('plumber');
  });

  it('detects plumber from Ukrainian text with more context', () => {
    const result = detectCategoryFromText('Терміново потрібен сантехнік, протікає кран у ванній');
    expect(result).toBe('plumber');
  });

  it('detects electrician from Russian text', () => {
    const result = detectCategoryFromText('нужен электрик');
    expect(result).toBe('electrician');
  });

  it('detects electrician from Russian text with more context', () => {
    const result = detectCategoryFromText('Срочно нужен электрик, не работает розетка');
    expect(result).toBe('electrician');
  });

  it('detects painter from German text', () => {
    const result = detectCategoryFromText('Maler gesucht');
    expect(result).toBe('painter');
  });

  it('detects painter from German text with more context', () => {
    const result = detectCategoryFromText('Ich suche einen Maler für die Wände');
    expect(result).toBe('painter');
  });

  it('detects auto from English text', () => {
    const result = detectCategoryFromText('car repair needed');
    expect(result).toBe('auto');
  });

  it('detects auto from English text with more context', () => {
    const result = detectCategoryFromText('I need someone to repair my car urgently');
    expect(result).toBe('auto');
  });

  it('returns null for empty text', () => {
    expect(detectCategoryFromText('')).toBeNull();
  });

  it('returns null for very short text', () => {
    expect(detectCategoryFromText('ab')).toBeNull();
  });

  it('returns null for gibberish text', () => {
    expect(detectCategoryFromText('xyz qwerty asdfgh')).toBeNull();
  });

  it('returns null for text with no keyword matches', () => {
    expect(detectCategoryFromText('hello world test')).toBeNull();
  });

  it('detects carpenter from mixed language text', () => {
    const result = detectCategoryFromText('need tischler for door repair');
    expect(result).toBe('carpenter');
  });

  it('detects cleaning from Ukrainian text', () => {
    const result = detectCategoryFromText('потрібне прибирання квартири');
    expect(result).toBe('cleaning');
  });

  it('detects hairdresser from Russian text', () => {
    const result = detectCategoryFromText('ищу хорошего парикмахера');
    expect(result).toBe('hairdresser');
  });

  it('detects translation service from German text', () => {
    const result = detectCategoryFromText('Brauche professionelle Übersetzung und Dolmetscher für Dokumente');
    expect(result).toBe('translation');
  });

  it('detects moving service from Ukrainian text', () => {
    const result = detectCategoryFromText('потрібна допомога з переїздом');
    expect(result).toBe('moving');
  });

  it('detects locksmith from emergency text', () => {
    const result = detectCategoryFromText('зачинився на вулиці, потрібен замок відкрити');
    expect(result).toBe('locksmith');
  });

  it('prioritizes more specific keywords', () => {
    // 'auto-mechanic' keywords are longer/more specific than generic 'auto'
    const result = detectCategoryFromText('потрібен автомеханік для діагностики двигуна');
    expect(result).toBe('auto-mechanic');
  });

  it('handles case insensitive matching', () => {
    expect(detectCategoryFromText('САНТЕХНІК')).toBe('plumber');
    expect(detectCategoryFromText('ELECTRICIAN')).toBe('electrician');
  });

  it('handles text with extra whitespace', () => {
    const result = detectCategoryFromText('   потрібен   сантехнік   ');
    expect(result).toBe('plumber');
  });
});

describe('detectCategoriesFromText', () => {
  it('returns multiple results with scores', () => {
    const results = detectCategoriesFromText('потрібен сантехнік для ремонту труб');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]).toHaveProperty('slug');
    expect(results[0]).toHaveProperty('score');
    expect(typeof results[0].score).toBe('number');
  });

  it('returns results sorted by score (highest first)', () => {
    const results = detectCategoriesFromText('електрик для ремонту проводки та розетки');
    expect(results.length).toBeGreaterThan(0);
    // Verify scores are in descending order
    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1].score).toBeGreaterThanOrEqual(results[i].score);
    }
  });

  it('respects limit parameter', () => {
    const results = detectCategoriesFromText('потрібен сантехнік для ремонту', 2);
    expect(results.length).toBeLessThanOrEqual(2);
  });

  it('returns fewer results than limit if not enough matches', () => {
    const results = detectCategoriesFromText('потрібен сантехнік', 10);
    // Only plumber-related categories should match
    expect(results.length).toBeGreaterThan(0);
    expect(results.length).toBeLessThan(10);
  });

  it('returns default limit of 3 results', () => {
    const results = detectCategoriesFromText('ремонт квартири: сантехнік, електрик, маляр');
    expect(results.length).toBeLessThanOrEqual(3);
  });

  it('returns top category as plumber for plumbing text', () => {
    const results = detectCategoriesFromText('протікає кран, потрібен сантехнік');
    expect(results[0].slug).toBe('plumber');
  });

  it('returns empty array for empty text', () => {
    expect(detectCategoriesFromText('')).toEqual([]);
  });

  it('returns empty array for very short text', () => {
    expect(detectCategoriesFromText('ab')).toEqual([]);
  });

  it('returns empty array for gibberish text', () => {
    expect(detectCategoriesFromText('xyz qwerty asdfgh')).toEqual([]);
  });

  it('handles limit of 1', () => {
    const results = detectCategoriesFromText('потрібен електрик та маляр', 1);
    expect(results.length).toBe(1);
    expect(results[0].slug).toBe('electrician');
  });

  it('detects multiple related categories', () => {
    const results = detectCategoriesFromText('ремонт квартири: потрібна укладка плитки та кахель, фарбування стін та маляр');
    expect(results.length).toBeGreaterThan(1);
    const slugs = results.map(r => r.slug);
    expect(slugs).toContain('tiler');
    expect(slugs).toContain('painter');
  });

  it('scores longer keywords higher', () => {
    // "водопровід" (10 chars) should score higher than "труба" (5 chars)
    const results = detectCategoriesFromText('ремонт водопроводу та труб');
    expect(results[0].slug).toBe('plumber');
    expect(results[0].score).toBeGreaterThan(0);
  });

  it('handles multilingual text with multiple categories', () => {
    const results = detectCategoriesFromText('need plumber and electrician for renovation');
    const slugs = results.map(r => r.slug);
    expect(slugs).toContain('plumber');
    expect(slugs).toContain('electrician');
  });

  it('returns consistent results for same input', () => {
    const text = 'потрібен сантехнік';
    const results1 = detectCategoriesFromText(text);
    const results2 = detectCategoriesFromText(text);
    expect(results1).toEqual(results2);
  });
});
