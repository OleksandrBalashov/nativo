import { translateText, translateToAllLanguages, SUPPORTED_LANGUAGES } from '@/lib/translate';

// ------------------------------------------------------------------
// Helpers
// ------------------------------------------------------------------
function makeResponse(rows: string[][]): Response {
  return {
    ok: true,
    json: () =>
      Promise.resolve([
        rows.map((row) => [row[0], row[1] ?? '', null, null, 1]),
        null,
        'auto',
      ]),
  } as unknown as Response;
}

function makeBadResponse(): Response {
  return { ok: false, json: () => Promise.resolve({}) } as unknown as Response;
}

// ------------------------------------------------------------------
// Setup: provide global.fetch mock (jsdom doesn't include it by default)
// ------------------------------------------------------------------
const mockFetch = jest.fn<Promise<Response>, [string, RequestInit?]>();

beforeAll(() => {
  (global as any).fetch = mockFetch;
});

beforeEach(() => {
  mockFetch.mockReset();
});

afterAll(() => {
  delete (global as any).fetch;
});

// ------------------------------------------------------------------
// Tests
// ------------------------------------------------------------------
describe('SUPPORTED_LANGUAGES', () => {
  it('contains en, uk, ru, de', () => {
    expect(SUPPORTED_LANGUAGES).toContain('en');
    expect(SUPPORTED_LANGUAGES).toContain('uk');
    expect(SUPPORTED_LANGUAGES).toContain('ru');
    expect(SUPPORTED_LANGUAGES).toContain('de');
    expect(SUPPORTED_LANGUAGES).toHaveLength(4);
  });
});

describe('translateText', () => {
  it('returns translated text on success', async () => {
    mockFetch.mockResolvedValueOnce(makeResponse([['Hallo Welt']]));
    const result = await translateText('Hello World', 'de');
    expect(result).toBe('Hallo Welt');
  });

  it('calls Google Translate endpoint with correct params', async () => {
    mockFetch.mockResolvedValueOnce(makeResponse([['test']]));

    await translateText('test', 'de');

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url] = mockFetch.mock.calls[0];
    expect(url).toContain('translate.googleapis.com');
    expect(url).toContain('tl=de');
    expect(url).toContain('sl=auto');
  });

  it('returns original text when response is not ok', async () => {
    mockFetch.mockResolvedValueOnce(makeBadResponse());
    const result = await translateText('Hello', 'de');
    expect(result).toBe('Hello');
  });

  it('returns original text on network error', async () => {
    mockFetch.mockRejectedValueOnce(new Error('Network error'));
    const result = await translateText('Hello', 'de');
    expect(result).toBe('Hello');
  });

  it('returns empty string for empty input without calling fetch', async () => {
    const result = await translateText('', 'de');
    expect(result).toBe('');
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('returns original for whitespace-only input without calling fetch', async () => {
    const result = await translateText('   ', 'de');
    expect(result).toBe('   ');
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('concatenates multi-part translation responses', async () => {
    mockFetch.mockResolvedValueOnce(makeResponse([['Hallo '], ['Welt']]));
    const result = await translateText('Hello World', 'de');
    expect(result).toBe('Hallo Welt');
  });
});

describe('translateToAllLanguages', () => {
  it('returns translations for all 4 supported languages', async () => {
    mockFetch.mockResolvedValue(makeResponse([['Translated']]));
    const result = await translateToAllLanguages('Hello');

    expect(result).toHaveProperty('en');
    expect(result).toHaveProperty('uk');
    expect(result).toHaveProperty('ru');
    expect(result).toHaveProperty('de');
  });

  it('returns empty object for empty text without calling fetch', async () => {
    const result = await translateToAllLanguages('');
    expect(result).toEqual({});
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('makes exactly 4 fetch calls (one per language)', async () => {
    mockFetch.mockResolvedValue(makeResponse([['Translated']]));
    await translateToAllLanguages('Some text');
    expect(mockFetch).toHaveBeenCalledTimes(4);
  });

  it('falls back to original text for any failed language', async () => {
    mockFetch
      .mockResolvedValueOnce(makeResponse([['Hello']]))
      .mockResolvedValueOnce(makeResponse([['Привіт']]))
      .mockResolvedValueOnce(makeResponse([['Привет']]))
      .mockRejectedValueOnce(new Error('Network error'));

    const result = await translateToAllLanguages('Hello');

    expect(Object.keys(result)).toHaveLength(4);
    // The 4th language (de) fetch rejected → should fall back to original
    expect(result.de).toBe('Hello');
  });

  it('all languages fall back to original when fetch always fails', async () => {
    mockFetch.mockRejectedValue(new Error('Network error'));
    const result = await translateToAllLanguages('Hello');

    expect(result.en).toBe('Hello');
    expect(result.uk).toBe('Hello');
    expect(result.ru).toBe('Hello');
    expect(result.de).toBe('Hello');
  });
});
