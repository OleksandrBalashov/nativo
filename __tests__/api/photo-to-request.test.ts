/**
 * @jest-environment node
 */

// Must be set before route module loads (it reads env at top level)
process.env.OPENAI_API_KEY = 'test-key-123';

import { NextRequest } from 'next/server';

// Chainable Supabase mock builder
function createChainableMock(resolveValue: any = { data: null, error: null }) {
  const chain: any = {};
  const methods = ['select', 'eq', 'in', 'order', 'range', 'single', 'is', 'neq',
    'insert', 'update', 'delete', 'upsert', 'limit', 'not'];

  methods.forEach((method) => {
    chain[method] = jest.fn().mockReturnValue(chain);
  });

  chain.then = (resolve: any) => resolve(resolveValue);
  return chain;
}

// Mock state
let mockAuthUser: any = null;
let mockCategories: any[] = [];

const mockSupabaseFrom = jest.fn((table: string) => {
  if (table === 'categories') {
    return createChainableMock({ data: mockCategories, error: null });
  }
  return createChainableMock();
});

const mockGetUser = jest.fn();

jest.mock('@/lib/supabase/server', () => ({
  createServerClient: jest.fn(async () => ({
    from: mockSupabaseFrom,
    auth: { getUser: mockGetUser },
  })),
  createAdminClient: jest.fn(() => ({
    from: mockSupabaseFrom,
  })),
}));

// Mock fetch for OpenAI API
const originalFetch = global.fetch;

beforeAll(() => {
  (global as any).fetch = jest.fn();
});

afterAll(() => {
  global.fetch = originalFetch;
});

import { POST } from '@/app/api/ai/photo-to-request/route';

describe('Photo-to-Request API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthUser = { id: 'user-123', email: 'user@example.com' };
    mockCategories = [
      { id: 1, slug: 'plumbing', name_uk: 'Сантехніка', name_en: 'Plumbing', name_de: 'Sanitär', name_ru: 'Сантехника', parent_id: 10 },
      { id: 2, slug: 'electrical', name_uk: 'Електрика', name_en: 'Electrical', name_de: 'Elektrik', name_ru: 'Электрика', parent_id: 10 },
    ];
    mockGetUser.mockResolvedValue({ data: { user: mockAuthUser } });
  });

  it('requires authentication', async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null } });

    const request = new NextRequest('http://localhost/api/ai/photo-to-request', {
      method: 'POST',
      body: JSON.stringify({ image_url: 'https://example.com/photo.jpg' }),
    });

    const response = await POST(request);

    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.error).toBe('Unauthorized');
  });

  it('requires image_url', async () => {
    const request = new NextRequest('http://localhost/api/ai/photo-to-request', {
      method: 'POST',
      body: JSON.stringify({}),
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toContain('image_url');
  });

  it('returns parsed AI suggestion on success', async () => {
    const aiResponse = {
      title: 'Ремонт труби',
      description: 'Потрібен ремонт протікаючої труби на кухні',
      category_id: 1,
      urgency: 'high',
      estimated_price_from: 50,
      estimated_price_to: 150,
      detected_issue: 'Leaking pipe under kitchen sink',
    };

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify(aiResponse) } }],
      }),
    });

    const request = new NextRequest('http://localhost/api/ai/photo-to-request', {
      method: 'POST',
      body: JSON.stringify({ image_url: 'https://example.com/pipe.jpg', language: 'uk' }),
    });

    const response = await POST(request);

    expect(response.status).toBe(200);
    const data = await response.json();

    expect(data.success).toBe(true);
    expect(data.suggestion.title).toBe('Ремонт труби');
    expect(data.suggestion.category_id).toBe(1);
    expect(data.suggestion.is_urgent).toBe(true);
    expect(data.suggestion.estimated_price_from).toBe(50);
    expect(data.suggestion.estimated_price_to).toBe(150);
    expect(data.suggestion.detected_issue).toBe('Leaking pipe under kitchen sink');
  });

  it('handles non-urgent responses', async () => {
    const aiResponse = {
      title: 'Painting wall',
      description: 'Need to repaint bedroom wall',
      category_id: null,
      urgency: 'low',
      estimated_price_from: null,
      estimated_price_to: null,
      detected_issue: 'Wall needs repainting',
    };

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify(aiResponse) } }],
      }),
    });

    const request = new NextRequest('http://localhost/api/ai/photo-to-request', {
      method: 'POST',
      body: JSON.stringify({ image_url: 'https://example.com/wall.jpg' }),
    });

    const response = await POST(request);

    expect(response.status).toBe(200);
    const data = await response.json();

    expect(data.suggestion.is_urgent).toBe(false);
    expect(data.suggestion.category_id).toBeNull();
  });

  it('handles OpenAI API error', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      text: async () => 'Rate limit exceeded',
    });

    const request = new NextRequest('http://localhost/api/ai/photo-to-request', {
      method: 'POST',
      body: JSON.stringify({ image_url: 'https://example.com/photo.jpg' }),
    });

    const response = await POST(request);

    expect(response.status).toBe(502);
    const data = await response.json();
    expect(data.error).toContain('AI analysis failed');
  });

  it('handles empty AI response', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: '' } }],
      }),
    });

    const request = new NextRequest('http://localhost/api/ai/photo-to-request', {
      method: 'POST',
      body: JSON.stringify({ image_url: 'https://example.com/photo.jpg' }),
    });

    const response = await POST(request);

    expect(response.status).toBe(502);
    const data = await response.json();
    expect(data.error).toContain('No AI response');
  });

  it('handles malformed AI JSON response', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'This is not JSON' } }],
      }),
    });

    const request = new NextRequest('http://localhost/api/ai/photo-to-request', {
      method: 'POST',
      body: JSON.stringify({ image_url: 'https://example.com/photo.jpg' }),
    });

    const response = await POST(request);

    expect(response.status).toBe(502);
    const data = await response.json();
    expect(data.error).toContain('parse');
  });

  it('strips markdown code blocks from AI response', async () => {
    const aiResponse = {
      title: 'Fix door',
      description: 'Door hinge repair needed',
      category_id: 2,
      urgency: 'medium',
      estimated_price_from: 30,
      estimated_price_to: 80,
      detected_issue: 'Broken door hinge',
    };

    const wrappedResponse = '```json\n' + JSON.stringify(aiResponse) + '\n```';

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: wrappedResponse } }],
      }),
    });

    const request = new NextRequest('http://localhost/api/ai/photo-to-request', {
      method: 'POST',
      body: JSON.stringify({ image_url: 'https://example.com/door.jpg', language: 'en' }),
    });

    const response = await POST(request);

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.suggestion.title).toBe('Fix door');
    expect(data.suggestion.is_urgent).toBe(false); // medium is not urgent
  });
});
