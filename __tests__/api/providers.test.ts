/**
 * @jest-environment node
 */

import { NextRequest } from 'next/server';

// Build a chainable Supabase mock
function createChainableMock(resolveValue: any = { data: [], error: null, count: 0 }) {
  const chain: any = {};
  const methods = ['select', 'eq', 'in', 'order', 'range', 'single', 'is', 'neq', 'ilike'];

  methods.forEach((method) => {
    chain[method] = jest.fn().mockReturnValue(chain);
  });

  // Make the chain thenable so await works
  chain.then = (resolve: any) => resolve(resolveValue);

  return chain;
}

// Mock data
const mockProviders = [
  {
    id: 'provider-1',
    title: 'Plumber Service',
    description: 'Professional plumbing',
    city: 'Berlin',
    country: 'DE',
    category_id: 1,
    is_active: true,
    is_verified: true,
    rating: 4.8,
    reviews_count: 15,
    price_from: 50,
    languages_spoken: ['uk', 'de'],
    skills: ['plumbing', 'repair'],
    created_at: '2024-01-01',
    updated_at: '2024-06-01',
    users: { full_name: 'Ivan Shevchenko', avatar_url: null },
    categories: { slug: 'plumber', name_uk: 'Сантехнік', name_ru: 'Сантехник', name_de: 'Klempner', name_en: 'Plumber' },
  },
  {
    id: 'provider-2',
    title: 'Electric Expert',
    description: 'All electrical work',
    city: 'Munich',
    country: 'DE',
    category_id: 2,
    is_active: true,
    is_verified: false,
    rating: 4.2,
    reviews_count: 8,
    price_from: 40,
    languages_spoken: ['uk', 'en'],
    skills: ['electrical', 'wiring'],
    created_at: '2024-02-01',
    updated_at: '2024-05-01',
    users: { full_name: 'Olena Koval', avatar_url: null },
    categories: { slug: 'electrician', name_uk: 'Електрик', name_ru: 'Электрик', name_de: 'Elektriker', name_en: 'Electrician' },
  },
  {
    id: 'provider-3',
    title: 'Berlin Painter',
    description: 'Interior and exterior painting',
    city: 'Berlin',
    country: 'DE',
    category_id: 3,
    is_active: true,
    is_verified: true,
    rating: 4.5,
    reviews_count: 10,
    price_from: 30,
    languages_spoken: ['de'],
    skills: ['painting', 'wallpaper'],
    created_at: '2024-03-01',
    updated_at: '2024-04-01',
    users: { full_name: 'Hans Mueller', avatar_url: null },
    categories: { slug: 'painter', name_uk: 'Маляр', name_ru: 'Маляр', name_de: 'Maler', name_en: 'Painter' },
  },
];

// Create configurable mock for providers query
let mockProvidersData = [...mockProviders];
let mockProvidersCount = mockProviders.length;
let mockProviderError: any = null;
let mockCategoryData: any = { id: 1 };
let mockCategoryError: any = null;
let mockUserData: any = null;

const mockProviderChain = createChainableMock();
const mockCategoryChain = createChainableMock();

const mockSupabaseFrom = jest.fn((table: string) => {
  if (table === 'providers') {
    const chain = createChainableMock({
      data: mockProvidersData,
      error: mockProviderError,
      count: mockProvidersCount,
    });
    return chain;
  }
  if (table === 'categories') {
    const chain = createChainableMock({
      data: mockCategoryData,
      error: mockCategoryError,
    });
    return chain;
  }
  if (table === 'users') {
    return createChainableMock({ data: mockUserData, error: null });
  }
  return createChainableMock();
});

const mockGetUser = jest.fn().mockResolvedValue({
  data: { user: null },
});

const mockRpc = jest.fn().mockResolvedValue({ data: [], error: null });

jest.mock('@/lib/supabase/server', () => ({
  createServerClient: jest.fn(async () => ({
    from: mockSupabaseFrom,
    auth: { getUser: mockGetUser },
    rpc: mockRpc,
  })),
  createAdminClient: jest.fn(() => ({
    from: mockSupabaseFrom,
  })),
}));

import { GET } from '@/app/api/providers/route';

describe('GET /api/providers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockProvidersData = [...mockProviders];
    mockProvidersCount = mockProviders.length;
    mockProviderError = null;
    mockCategoryData = { id: 1 };
    mockUserData = null;
    mockGetUser.mockResolvedValue({ data: { user: null } });
  });

  it('returns providers list with pagination', async () => {
    const request = new NextRequest('http://localhost/api/providers');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toHaveProperty('data');
    expect(data).toHaveProperty('pagination');
    expect(data.pagination).toHaveProperty('page');
    expect(data.pagination).toHaveProperty('limit');
    expect(data.pagination).toHaveProperty('total');
    expect(data.pagination).toHaveProperty('totalPages');
  });

  it('defaults to page 1 and limit 20', async () => {
    const request = new NextRequest('http://localhost/api/providers');
    const response = await GET(request);
    const data = await response.json();

    expect(data.pagination.page).toBe(1);
    expect(data.pagination.limit).toBe(20);
  });

  it('accepts custom page parameter', async () => {
    const request = new NextRequest('http://localhost/api/providers?page=3');
    const response = await GET(request);
    const data = await response.json();

    expect(data.pagination.page).toBe(3);
  });

  it('clamps page to minimum of 1', async () => {
    const request = new NextRequest('http://localhost/api/providers?page=-5');
    const response = await GET(request);
    const data = await response.json();

    expect(data.pagination.page).toBe(1);
  });

  it('accepts custom limit parameter', async () => {
    const request = new NextRequest('http://localhost/api/providers?limit=50');
    const response = await GET(request);
    const data = await response.json();

    expect(data.pagination.limit).toBe(50);
  });

  it('clamps limit to maximum of 100', async () => {
    const request = new NextRequest('http://localhost/api/providers?limit=500');
    const response = await GET(request);
    const data = await response.json();

    expect(data.pagination.limit).toBe(100);
  });

  it('falls back to 20 when limit is 0 (falsy)', async () => {
    // parseInt('0') === 0 which is falsy, so `0 || 20` = 20
    const request = new NextRequest('http://localhost/api/providers?limit=0');
    const response = await GET(request);
    const data = await response.json();

    expect(data.pagination.limit).toBe(20);
  });

  it('clamps limit to minimum of 1 for negative values', async () => {
    const request = new NextRequest('http://localhost/api/providers?limit=-5');
    const response = await GET(request);
    const data = await response.json();

    expect(data.pagination.limit).toBe(1);
  });

  it('filters by category slug', async () => {
    const request = new NextRequest('http://localhost/api/providers?category=plumber');
    const response = await GET(request);

    expect(response.status).toBe(200);
    // Verify category lookup was initiated
    expect(mockSupabaseFrom).toHaveBeenCalledWith('categories');
  });

  it('filters by city', async () => {
    const request = new NextRequest('http://localhost/api/providers?city=Berlin');
    const response = await GET(request);

    expect(response.status).toBe(200);
    // City filter is applied to the query chain
    expect(mockSupabaseFrom).toHaveBeenCalledWith('providers');
  });

  it('filters by verified status', async () => {
    const request = new NextRequest('http://localhost/api/providers?verified=true');
    const response = await GET(request);

    expect(response.status).toBe(200);
  });

  it('sorts by newest', async () => {
    const request = new NextRequest('http://localhost/api/providers?sort=newest');
    const response = await GET(request);

    expect(response.status).toBe(200);
  });

  it('sorts by price ascending', async () => {
    const request = new NextRequest('http://localhost/api/providers?sort=price_asc');
    const response = await GET(request);

    expect(response.status).toBe(200);
  });

  it('sorts by price descending', async () => {
    const request = new NextRequest('http://localhost/api/providers?sort=price_desc');
    const response = await GET(request);

    expect(response.status).toBe(200);
  });

  it('sorts by reviews count', async () => {
    const request = new NextRequest('http://localhost/api/providers?sort=reviews');
    const response = await GET(request);

    expect(response.status).toBe(200);
  });

  it('defaults sort to rating/relevance', async () => {
    const request = new NextRequest('http://localhost/api/providers');
    const response = await GET(request);

    expect(response.status).toBe(200);
  });

  it('handles search query parameter', async () => {
    const request = new NextRequest('http://localhost/api/providers?search=plumber');
    const response = await GET(request);

    expect(response.status).toBe(200);
  });

  it('validates coordinates for radius search', async () => {
    const request = new NextRequest(
      'http://localhost/api/providers?lat=999&lng=999&radius=10'
    );
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toContain('Invalid coordinates');
  });

  it('returns 400 for out-of-range latitude', async () => {
    const request = new NextRequest(
      'http://localhost/api/providers?lat=-91&lng=13.4&radius=25'
    );
    const response = await GET(request);

    expect(response.status).toBe(400);
  });

  it('returns 400 for out-of-range longitude', async () => {
    const request = new NextRequest(
      'http://localhost/api/providers?lat=52.5&lng=181&radius=25'
    );
    const response = await GET(request);

    expect(response.status).toBe(400);
  });

  it('handles multiple filters simultaneously', async () => {
    const request = new NextRequest(
      'http://localhost/api/providers?category=plumber&city=Berlin&verified=true&sort=newest&page=1&limit=10'
    );
    const response = await GET(request);

    expect(response.status).toBe(200);
  });

  it('returns empty data array when no providers match', async () => {
    mockProvidersData = [];
    mockProvidersCount = 0;

    const request = new NextRequest('http://localhost/api/providers');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.data).toEqual([]);
    expect(data.pagination.total).toBe(0);
  });

  it('handles database errors gracefully', async () => {
    mockProviderError = { message: 'Database error' };

    const request = new NextRequest('http://localhost/api/providers');
    const response = await GET(request);
    const data = await response.json();

    // The route handles errors by returning empty results with pagination
    expect(response.status).toBe(200);
    expect(data.data).toEqual([]);
  });

  it('calculates totalPages correctly', async () => {
    mockProvidersCount = 50;

    const request = new NextRequest('http://localhost/api/providers?limit=10');
    const response = await GET(request);
    const data = await response.json();

    expect(data.pagination.totalPages).toBe(Math.ceil(50 / 10));
  });
});
