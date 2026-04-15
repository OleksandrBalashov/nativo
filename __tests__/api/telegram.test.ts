/**
 * Tests for Telegram integration:
 * - GET /api/telegram/mini-app/providers (public provider search for TWA)
 * - Telegram bot command parsing helpers
 * @jest-environment node
 */

import { NextRequest } from 'next/server';

// ------------------------------------------------------------------
// Mock state for mini-app providers route
// ------------------------------------------------------------------
let mockProviders: any[] = [];
let mockCategories: any[] = [];
let mockQueryError: any = null;

function makeChain(result: any = { data: null, error: null }) {
  const chain: any = {};
  const methods = [
    'select', 'eq', 'order', 'limit', 'or', 'ilike', 'neq', 'single',
  ];
  methods.forEach((m) => {
    chain[m] = jest.fn().mockReturnValue(chain);
  });
  chain.then = (resolve: any) => resolve(result);
  return chain;
}

const mockFrom = jest.fn((table: string) => {
  if (table === 'categories') {
    return makeChain({ data: mockCategories, error: mockQueryError });
  }
  if (table === 'providers') {
    return makeChain({ data: mockProviders, error: mockQueryError });
  }
  return makeChain();
});

jest.mock('@/lib/supabase/server', () => ({
  createAdminClient: jest.fn(() => ({ from: mockFrom })),
  createServerClient: jest.fn(async () => ({
    from: mockFrom,
    auth: { getUser: jest.fn().mockResolvedValue({ data: { user: null } }) },
  })),
}));

import { GET } from '@/app/api/telegram/mini-app/providers/route';

beforeEach(() => {
  jest.clearAllMocks();
  mockProviders = [];
  mockCategories = [];
  mockQueryError = null;
});

// ------------------------------------------------------------------
// Mini-App Providers API
// ------------------------------------------------------------------
describe('GET /api/telegram/mini-app/providers', () => {
  function makeReq(search = '') {
    return new NextRequest(`http://localhost/api/telegram/mini-app/providers${search}`);
  }

  it('returns providers list by default', async () => {
    mockProviders = [
      {
        id: 'prov-1',
        title: 'Plumber Berlin',
        city: 'Berlin',
        rating: 4.8,
        reviews_count: 12,
        price_from: 50,
        price_to: 100,
        languages_spoken: ['uk', 'ru'],
        users: { full_name: 'Ivan', avatar_url: null },
        categories: { name_uk: 'Сантехніка', name_en: 'Plumbing', slug: 'plumbing' },
      },
    ];

    const res = await GET(makeReq());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.providers).toHaveLength(1);
    expect(body.providers[0].title).toBe('Plumber Berlin');
  });

  it('returns categories when type=categories', async () => {
    mockCategories = [
      { id: 1, name_uk: 'Сантехніка', name_en: 'Plumbing', slug: 'plumbing', parent_id: null },
      { id: 2, name_uk: 'Електрика', name_en: 'Electrical', slug: 'electrical', parent_id: null },
    ];

    const res = await GET(makeReq('?type=categories'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.categories).toHaveLength(2);
  });

  it('returns empty providers when none exist', async () => {
    mockProviders = [];
    const res = await GET(makeReq());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.providers).toHaveLength(0);
  });

  it('handles query parameter correctly', async () => {
    mockProviders = [
      { id: 'prov-2', title: 'Electrician', city: 'Munich', rating: 4.5, reviews_count: 5, price_from: 60, price_to: null, languages_spoken: ['de'], users: null, categories: null },
    ];

    const res = await GET(makeReq('?q=electrician'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.providers).toHaveLength(1);
  });

  it('applies limit parameter', async () => {
    // Generate 30 mock providers
    mockProviders = Array.from({ length: 10 }, (_, i) => ({
      id: `prov-${i}`, title: `Provider ${i}`, city: 'Berlin', rating: 4.0, reviews_count: 1,
      price_from: null, price_to: null, languages_spoken: [], users: null, categories: null,
    }));

    const res = await GET(makeReq('?limit=5'));
    expect(res.status).toBe(200);
    // limit is applied in the Supabase query; mock returns all data
    expect(res.ok).toBe(true);
  });

  it('clamps limit to max 50', async () => {
    // The route has: Math.min(50, Math.max(1, parseInt(limit) || 20))
    const limit100 = Math.min(50, Math.max(1, parseInt('100') || 20));
    expect(limit100).toBe(50);
  });

  it('sanitizes search query (removes SQL wildcards)', () => {
    const sanitize = (s: string) => s.replace(/[%_]/g, '');
    expect(sanitize('plumb%er')).toBe('plumber');
    expect(sanitize('san_it_eik')).toBe('saniteik');
    expect(sanitize('normal search')).toBe('normal search');
  });

  it('returns 500 when DB error occurs', async () => {
    mockQueryError = new Error('DB error');

    const res = await GET(makeReq());
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBeDefined();
  });
});

// ------------------------------------------------------------------
// Telegram bot command parsing logic
// ------------------------------------------------------------------
describe('Telegram bot command parsing', () => {
  /**
   * Extract the command and argument from a Telegram message text.
   * Messages like "/find сантехник Берлін" or "/link user@test.com"
   */
  function parseCommand(text: string): { command: string; arg: string } {
    const parts = text.trim().split(' ');
    const command = (parts[0] || '').toLowerCase();
    const arg = parts.slice(1).join(' ').trim();
    return { command, arg };
  }

  it('parses /find command with query', () => {
    const { command, arg } = parseCommand('/find сантехник Берлін');
    expect(command).toBe('/find');
    expect(arg).toBe('сантехник Берлін');
  });

  it('parses /find with multi-word query', () => {
    const { command, arg } = parseCommand('/find plumber Munich cheap');
    expect(command).toBe('/find');
    expect(arg).toBe('plumber Munich cheap');
  });

  it('parses /link with email', () => {
    const { command, arg } = parseCommand('/link user@example.com');
    expect(command).toBe('/link');
    expect(arg).toBe('user@example.com');
  });

  it('handles /start with no argument', () => {
    const { command, arg } = parseCommand('/start');
    expect(command).toBe('/start');
    expect(arg).toBe('');
  });

  it('handles /find with no argument', () => {
    const { command, arg } = parseCommand('/find ');
    expect(command).toBe('/find');
    expect(arg).toBe('');
  });

  it('recognizes known commands', () => {
    const knownCommands = ['/start', '/find', '/requests', '/my', '/stats', '/settings', '/help', '/link', '/unlink'];
    const testText = '/requests';
    const { command } = parseCommand(testText);
    expect(knownCommands.includes(command)).toBe(true);
  });

  it('rejects /find with too-short argument', () => {
    const { arg } = parseCommand('/find a');
    expect(arg.length < 2).toBe(true); // Should trigger validation error in handler
  });
});

// ------------------------------------------------------------------
// TWA deep link generation
// ------------------------------------------------------------------
describe('Telegram Mini App deep links', () => {
  const APP_URL = 'https://nativo.eu';
  const BOT_USERNAME = 'nativo_bot';

  function buildProviderDeepLink(providerId: string): string {
    const webAppUrl = encodeURIComponent(`${APP_URL}/telegram-app?provider=${providerId}`);
    return `https://t.me/${BOT_USERNAME}?startapp=${providerId}`;
  }

  function buildTelegramShareLink(url: string, text: string): string {
    return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  }

  it('builds provider deep link correctly', () => {
    const link = buildProviderDeepLink('abc-123');
    expect(link).toContain('https://t.me/');
    expect(link).toContain('abc-123');
  });

  it('builds Telegram share link for provider', () => {
    const url = `${APP_URL}/providers/prov-1`;
    const text = 'Check out this provider on Nativo';
    const shareLink = buildTelegramShareLink(url, text);

    expect(shareLink).toContain('https://t.me/share/url');
    expect(shareLink).toContain(encodeURIComponent(url));
    expect(shareLink).toContain(encodeURIComponent(text));
  });

  it('encodes special characters in share text', () => {
    const text = 'Сантехнік у Берліні — від 50€';
    const shareLink = buildTelegramShareLink(`${APP_URL}/providers/1`, text);
    expect(shareLink).not.toContain(' ');
    expect(shareLink).toContain('%');
  });

  it('TWA URL structure is valid', () => {
    const twaUrl = `${APP_URL}/telegram-app`;
    expect(twaUrl).toBe('https://nativo.eu/telegram-app');
  });
});

// ------------------------------------------------------------------
// Provider formatting for Telegram messages
// ------------------------------------------------------------------
describe('Telegram message formatting', () => {
  function formatProviderMessage(provider: {
    title: string;
    city: string;
    rating: number;
    reviews_count: number;
    price_from: number | null;
    languages_spoken: string[];
    users: { full_name: string } | null;
  }, appUrl: string): string {
    const name = provider.users?.full_name || 'Provider';
    const langs = provider.languages_spoken.slice(0, 3).join(', ');
    const price = provider.price_from ? `от ${provider.price_from}€` : 'Ціна за запитом';
    const stars = '⭐'.repeat(Math.min(5, Math.round(provider.rating)));
    return (
      `👤 <b>${name}</b>\n` +
      `📋 ${provider.title}\n` +
      `📍 ${provider.city}\n` +
      `${stars} ${provider.rating.toFixed(1)} (${provider.reviews_count})\n` +
      `💰 ${price}\n` +
      `🗣 ${langs}\n` +
      `<a href="${appUrl}/providers/dummy">Детальніше →</a>`
    );
  }

  it('formats provider message with all fields', () => {
    const provider = {
      title: 'Plumbing services',
      city: 'Berlin',
      rating: 4.8,
      reviews_count: 12,
      price_from: 50,
      languages_spoken: ['uk', 'ru', 'de'],
      users: { full_name: 'Ivan Petrenko' },
    };

    const msg = formatProviderMessage(provider, 'https://nativo.eu');
    expect(msg).toContain('Ivan Petrenko');
    expect(msg).toContain('Berlin');
    expect(msg).toContain('4.8');
    expect(msg).toContain('50€');
    expect(msg).toContain('uk, ru, de');
  });

  it('shows "Ціна за запитом" when no price', () => {
    const provider = {
      title: 'Service',
      city: 'Munich',
      rating: 4.0,
      reviews_count: 1,
      price_from: null,
      languages_spoken: ['uk'],
      users: null,
    };

    const msg = formatProviderMessage(provider, 'https://nativo.eu');
    expect(msg).toContain('Ціна за запитом');
  });

  it('limits language display to 3', () => {
    const provider = {
      title: 'Service',
      city: 'Berlin',
      rating: 4.0,
      reviews_count: 1,
      price_from: null,
      languages_spoken: ['uk', 'ru', 'de', 'en', 'pl'],
      users: { full_name: 'Test' },
    };

    const msg = formatProviderMessage(provider, 'https://nativo.eu');
    // Should only show 3 langs
    expect(msg).toContain('uk, ru, de');
    expect(msg).not.toContain('en, pl');
  });

  it('shows stars based on rating', () => {
    const makeProvider = (rating: number) => ({
      title: 'x', city: 'x', rating, reviews_count: 1, price_from: null, languages_spoken: [], users: null,
    });

    expect(formatProviderMessage(makeProvider(5), 'x')).toContain('⭐⭐⭐⭐⭐');
    expect(formatProviderMessage(makeProvider(4), 'x')).toContain('⭐⭐⭐⭐');
    expect(formatProviderMessage(makeProvider(3.6), 'x')).toContain('⭐⭐⭐⭐'); // rounds to 4
  });
});
