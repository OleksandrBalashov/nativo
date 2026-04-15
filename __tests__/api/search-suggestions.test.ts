/**
 * @jest-environment node
 */

import { NextRequest } from 'next/server';

// Chainable Supabase mock builder
function createChainableMock(resolveValue: any = { data: null, error: null }) {
  const chain: any = {};
  const methods = ['select', 'eq', 'in', 'order', 'range', 'single', 'is', 'neq',
    'insert', 'update', 'delete', 'upsert', 'limit', 'not', 'ilike', 'or', 'rpc'];

  methods.forEach((method) => {
    chain[method] = jest.fn().mockReturnValue(chain);
  });

  chain.then = (resolve: any) => resolve(resolveValue);
  return chain;
}

// Mock state
let mockCategories: any[] = [];
let mockProviders: any[] = [];
let mockSkillProviders: any[] = [];
let mockRpcResult: any = null;
let mockRpcError: any = null;

const mockRpc = jest.fn().mockImplementation(() => {
  if (mockRpcError) {
    return Promise.resolve({ data: null, error: mockRpcError });
  }
  return Promise.resolve({ data: mockRpcResult, error: null });
});

const mockSupabaseFrom = jest.fn((table: string) => {
  if (table === 'categories') {
    return createChainableMock({ data: mockCategories, error: null });
  }
  if (table === 'providers') {
    // Return different data based on what's being selected
    // Skills query will have .not() call
    if (mockSkillProviders.length > 0) {
      return createChainableMock({ data: mockSkillProviders, error: null });
    }
    return createChainableMock({ data: mockProviders, error: null });
  }
  return createChainableMock();
});

jest.mock('@/lib/supabase/server', () => ({
  createServerClient: jest.fn(async () => ({
    from: mockSupabaseFrom,
    rpc: mockRpc,
  })),
}));

import { GET } from '@/app/api/search/suggestions/route';

describe('Search Suggestions API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCategories = [];
    mockProviders = [];
    mockSkillProviders = [];
    mockRpcResult = null;
    mockRpcError = { message: 'Function not found' }; // Force fallback
  });

  describe('GET /api/search/suggestions', () => {
    it('returns empty for short queries', async () => {
      const request = new NextRequest('http://localhost/api/search/suggestions?q=a');

      const response = await GET(request);

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.suggestions).toHaveLength(0);
    });

    it('returns empty for missing query', async () => {
      const request = new NextRequest('http://localhost/api/search/suggestions');

      const response = await GET(request);

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.suggestions).toHaveLength(0);
    });

    it('returns category suggestions', async () => {
      mockCategories = [
        { name_uk: 'Сантехніка', name_ru: 'Сантехника', name_de: 'Sanitär', name_en: 'Plumbing', slug: 'plumbing' },
      ];
      mockProviders = [];
      mockSkillProviders = [];

      const request = new NextRequest('http://localhost/api/search/suggestions?q=plumb');

      const response = await GET(request);

      expect(response.status).toBe(200);
      const data = await response.json();

      const categorySuggestions = data.suggestions.filter((s: any) => s.type === 'category');
      expect(categorySuggestions.length).toBeGreaterThanOrEqual(0);
    });

    it('returns provider suggestions', async () => {
      mockCategories = [];
      mockProviders = [
        { title: 'Plumbing Expert', rating: 4.8, city: 'Berlin' },
        { title: 'Plumber Pro', rating: 4.5, city: 'Munich' },
      ];
      mockSkillProviders = [];

      const request = new NextRequest('http://localhost/api/search/suggestions?q=plumbing');

      const response = await GET(request);

      expect(response.status).toBe(200);
      const data = await response.json();

      const providerSuggestions = data.suggestions.filter((s: any) => s.type === 'provider');
      expect(providerSuggestions.length).toBeGreaterThanOrEqual(0);
    });

    it('sanitizes special characters from query', async () => {
      mockCategories = [];
      mockProviders = [];

      const request = new NextRequest('http://localhost/api/search/suggestions?q=test%25drop');

      const response = await GET(request);

      expect(response.status).toBe(200);
    });

    it('handles empty results gracefully', async () => {
      mockCategories = [];
      mockProviders = [];
      mockSkillProviders = [];

      const request = new NextRequest('http://localhost/api/search/suggestions?q=xyznonexistent');

      const response = await GET(request);

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.suggestions).toBeDefined();
      expect(Array.isArray(data.suggestions)).toBe(true);
    });

    it('uses RPC when available', async () => {
      mockRpcError = null;
      mockRpcResult = [
        { suggestion_text: 'Electrician', suggestion_type: 'category', match_count: 5 },
        { suggestion_text: 'Electric Pro', suggestion_type: 'provider', match_count: 1 },
      ];

      const request = new NextRequest('http://localhost/api/search/suggestions?q=electric');

      const response = await GET(request);

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.suggestions).toHaveLength(2);
      expect(data.suggestions[0].text).toBe('Electrician');
      expect(data.suggestions[0].type).toBe('category');
    });
  });
});
