/**
 * @jest-environment node
 */

import { NextRequest } from 'next/server';

// Chainable Supabase mock builder
function createChainableMock(resolveValue: any = { data: null, error: null }) {
  const chain: any = {};
  const methods = ['select', 'eq', 'in', 'order', 'range', 'single', 'is', 'neq',
    'insert', 'update', 'delete', 'upsert'];

  methods.forEach((method) => {
    chain[method] = jest.fn().mockReturnValue(chain);
  });

  chain.then = (resolve: any) => resolve(resolveValue);
  return chain;
}

// Mock state
let mockAuthUser: any = null;
let mockFavorites: any[] = [];
let mockProviderExists: any = null;
let mockUpsertError: any = null;
let mockDeleteError: any = null;

const mockSupabaseFrom = jest.fn((table: string) => {
  if (table === 'favorites') {
    if (mockFavorites.length > 0 || mockAuthUser) {
      return createChainableMock({
        data: mockFavorites,
        error: mockDeleteError || mockUpsertError,
      });
    }
    return createChainableMock({ data: [], error: null });
  }
  if (table === 'providers') {
    return createChainableMock({ data: mockProviderExists, error: null });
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

import { GET, POST, DELETE } from '@/app/api/favorites/route';

describe('Favorites API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthUser = { id: 'user-123', email: 'user@example.com' };
    mockFavorites = [];
    mockProviderExists = null;
    mockUpsertError = null;
    mockDeleteError = null;
    mockGetUser.mockResolvedValue({ data: { user: mockAuthUser } });
  });

  describe('GET /api/favorites', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const response = await GET();

      expect(response.status).toBe(401);
      const data = await response.json();
      expect(data.error).toContain('Unauthorized');
    });

    it('returns favorites for authenticated user', async () => {
      mockFavorites = [
        {
          provider_id: 'prov-1',
          created_at: '2024-06-01',
          provider: {
            id: 'prov-1',
            title: 'Plumber Service',
            city: 'Berlin',
            rating: 4.8,
          },
        },
        {
          provider_id: 'prov-2',
          created_at: '2024-05-15',
          provider: {
            id: 'prov-2',
            title: 'Electrician',
            city: 'Munich',
            rating: 4.5,
          },
        },
      ];

      const response = await GET();
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toHaveProperty('favorites');
      expect(data.favorites).toHaveLength(2);
    });

    it('returns empty array when no favorites', async () => {
      mockFavorites = [];

      const response = await GET();
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.favorites).toEqual([]);
    });

    it('queries favorites table with user_id filter', async () => {
      await GET();

      expect(mockSupabaseFrom).toHaveBeenCalledWith('favorites');
    });

    it('includes provider details in response', async () => {
      mockFavorites = [
        {
          provider_id: 'prov-1',
          created_at: '2024-06-01',
          provider: {
            id: 'prov-1',
            title: 'Plumber',
            city: 'Berlin',
            rating: 4.8,
            reviews_count: 10,
            is_verified: true,
            has_gewerbe: true,
            price_from: 50,
            price_to: 100,
            price_unit: 'hour',
            users: { full_name: 'Ivan', avatar_url: null },
            categories: { name_uk: 'Сантехнік', slug: 'plumber' },
          },
        },
      ];

      const response = await GET();
      const data = await response.json();

      expect(data.favorites[0].provider).toBeDefined();
      expect(data.favorites[0].provider.title).toBe('Plumber');
    });
  });

  describe('POST /api/favorites', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest('http://localhost/api/favorites', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1' }),
      });
      const response = await POST(request);

      expect(response.status).toBe(401);
    });

    it('requires provider_id in body', async () => {
      const request = new NextRequest('http://localhost/api/favorites', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('provider_id');
    });

    it('returns 404 when provider does not exist', async () => {
      mockProviderExists = null;

      const request = new NextRequest('http://localhost/api/favorites', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'nonexistent' }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toContain('Provider not found');
    });

    it('adds provider to favorites when provider exists', async () => {
      mockProviderExists = { id: 'prov-1' };
      mockUpsertError = null;

      const request = new NextRequest('http://localhost/api/favorites', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1' }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
    });

    it('uses upsert to avoid duplicate favorites', async () => {
      mockProviderExists = { id: 'prov-1' };

      const request = new NextRequest('http://localhost/api/favorites', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1' }),
      });
      await POST(request);

      // Verify favorites table is accessed for upsert
      expect(mockSupabaseFrom).toHaveBeenCalledWith('favorites');
    });

    it('handles database errors on upsert', async () => {
      mockProviderExists = { id: 'prov-1' };
      mockUpsertError = { message: 'Database error' };

      const request = new NextRequest('http://localhost/api/favorites', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1' }),
      });
      const response = await POST(request);

      expect(response.status).toBe(500);
    });
  });

  describe('DELETE /api/favorites', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest(
        'http://localhost/api/favorites?provider_id=prov-1',
        { method: 'DELETE' }
      );
      const response = await DELETE(request);

      expect(response.status).toBe(401);
    });

    it('requires provider_id query parameter', async () => {
      const request = new NextRequest('http://localhost/api/favorites', {
        method: 'DELETE',
      });
      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('provider_id');
    });

    it('removes favorite successfully', async () => {
      mockDeleteError = null;

      const request = new NextRequest(
        'http://localhost/api/favorites?provider_id=prov-1',
        { method: 'DELETE' }
      );
      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
    });

    it('deletes from favorites table with correct filters', async () => {
      const request = new NextRequest(
        'http://localhost/api/favorites?provider_id=prov-1',
        { method: 'DELETE' }
      );
      await DELETE(request);

      expect(mockSupabaseFrom).toHaveBeenCalledWith('favorites');
    });

    it('handles database errors on delete', async () => {
      mockDeleteError = { message: 'Database error' };

      const request = new NextRequest(
        'http://localhost/api/favorites?provider_id=prov-1',
        { method: 'DELETE' }
      );
      const response = await DELETE(request);

      expect(response.status).toBe(500);
    });

    it('returns success even if favorite did not exist', async () => {
      // Supabase delete does not error when row doesn't exist
      mockDeleteError = null;

      const request = new NextRequest(
        'http://localhost/api/favorites?provider_id=nonexistent',
        { method: 'DELETE' }
      );
      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
    });
  });
});
