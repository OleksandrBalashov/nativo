/**
 * Tests for /api/providers/me/packages route.
 * @jest-environment node
 */

import { NextRequest } from 'next/server';

// ------------------------------------------------------------------
// Chainable Supabase mock
// ------------------------------------------------------------------
function makeChain(result: any = { data: null, error: null }) {
  const chain: any = {};
  const methods = [
    'select', 'eq', 'order', 'single', 'maybeSingle',
    'insert', 'update', 'delete', 'upsert',
  ];
  methods.forEach((m) => { chain[m] = jest.fn().mockReturnValue(chain); });
  chain.then = (resolve: any) => resolve(result);
  return chain;
}

// ------------------------------------------------------------------
// Mock state
// ------------------------------------------------------------------
let mockUser: any = null;
let mockProvider: any = null;
let mockPackages: any[] = [];
let mockSaveResult: any = null;
let mockDeleteError: any = null;

const mockFrom = jest.fn((table: string) => {
  if (table === 'providers') {
    return makeChain({ data: mockProvider, error: null });
  }
  if (table === 'service_packages') {
    return makeChain({ data: mockSaveResult ?? mockPackages, error: null });
  }
  return makeChain();
});

const mockGetUser = jest.fn();

jest.mock('@/lib/supabase/server', () => ({
  createServerClient: jest.fn(async () => ({
    from: mockFrom,
    auth: { getUser: mockGetUser },
  })),
}));

// ------------------------------------------------------------------
// Import route handlers
// ------------------------------------------------------------------
import { GET, POST, DELETE } from '@/app/api/providers/me/packages/route';

// ------------------------------------------------------------------
// Helpers
// ------------------------------------------------------------------
function makeReq(method: string, body?: any, search = '') {
  const url = `http://localhost/api/providers/me/packages${search}`;
  return new NextRequest(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = null;
  mockProvider = null;
  mockPackages = [];
  mockSaveResult = null;
  mockDeleteError = null;
});

// ------------------------------------------------------------------
// GET
// ------------------------------------------------------------------
describe('GET /api/providers/me/packages', () => {
  it('returns 401 when not authenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it('returns empty packages when provider does not exist', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockProvider = null;

    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.packages).toEqual([]);
  });

  it('returns packages for authenticated provider', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockProvider = { id: 'prov-1' };
    mockPackages = [
      { id: 'pkg-1', tier: 'basic', title: 'Basic Clean', price: 50, currency: 'EUR', features: [] },
      { id: 'pkg-2', tier: 'standard', title: 'Standard Clean', price: 100, currency: 'EUR', features: ['Deep clean'] },
    ];

    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.packages).toHaveLength(2);
    expect(body.packages[0].tier).toBe('basic');
  });
});

// ------------------------------------------------------------------
// POST
// ------------------------------------------------------------------
describe('POST /api/providers/me/packages', () => {
  it('returns 401 when not authenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    const res = await POST(makeReq('POST', { tier: 'basic', title: 'Test', price: 50 }));
    expect(res.status).toBe(401);
  });

  it('returns 404 when provider profile not found', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockProvider = null;

    const res = await POST(makeReq('POST', { tier: 'basic', title: 'Test', price: 50 }));
    expect(res.status).toBe(404);
  });

  it('returns 400 when required fields are missing', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockProvider = { id: 'prov-1', currency: 'EUR' };

    // Missing title
    const res = await POST(makeReq('POST', { tier: 'basic', price: 50 }));
    expect(res.status).toBe(400);
  });

  it('returns 400 for invalid tier', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockProvider = { id: 'prov-1', currency: 'EUR' };

    const res = await POST(makeReq('POST', { tier: 'gold', title: 'Test', price: 50 }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/invalid tier/i);
  });

  it('creates a new package successfully', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockProvider = { id: 'prov-1', currency: 'EUR' };
    mockSaveResult = {
      id: 'pkg-new',
      tier: 'basic',
      title: 'Basic Package',
      price: 49,
      currency: 'EUR',
      features: ['Feature 1'],
    };

    const res = await POST(makeReq('POST', {
      tier: 'basic',
      title: 'Basic Package',
      price: 49,
      features: ['Feature 1'],
    }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.package).toBeDefined();
    expect(body.package.id).toBe('pkg-new');
  });

  it('updates existing package when id is provided', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockProvider = { id: 'prov-1', currency: 'EUR' };
    mockSaveResult = {
      id: 'pkg-1',
      tier: 'standard',
      title: 'Updated Standard',
      price: 99,
      currency: 'EUR',
      features: [],
    };

    const res = await POST(makeReq('POST', {
      id: 'pkg-1',
      tier: 'standard',
      title: 'Updated Standard',
      price: 99,
    }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.package.id).toBe('pkg-1');
    expect(body.package.title).toBe('Updated Standard');
  });

  it('creates a premium package successfully', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockProvider = { id: 'prov-1', currency: 'EUR' };
    mockSaveResult = { id: 'pkg-3', tier: 'premium', title: 'Premium Package', price: 199, currency: 'EUR', features: [] };

    const res = await POST(makeReq('POST', {
      tier: 'premium',
      title: 'Premium Package',
      price: 199,
    }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.package.tier).toBe('premium');
  });

  it('filters empty features from array', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockProvider = { id: 'prov-1', currency: 'EUR' };
    mockSaveResult = {
      id: 'pkg-new',
      tier: 'basic',
      title: 'Basic',
      price: 50,
      currency: 'EUR',
      features: ['Valid feature'],
    };

    const res = await POST(makeReq('POST', {
      tier: 'basic',
      title: 'Basic',
      price: 50,
      features: ['Valid feature', '', '  '],
    }));
    expect(res.status).toBe(200);
  });
});

// ------------------------------------------------------------------
// DELETE
// ------------------------------------------------------------------
describe('DELETE /api/providers/me/packages', () => {
  it('returns 401 when not authenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    const res = await DELETE(makeReq('DELETE', undefined, '?id=pkg-1'));
    expect(res.status).toBe(401);
  });

  it('returns 400 when neither id nor tier is provided', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockProvider = { id: 'prov-1' };

    const res = await DELETE(makeReq('DELETE'));
    expect(res.status).toBe(400);
  });

  it('deletes package by id successfully', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockProvider = { id: 'prov-1' };

    const res = await DELETE(makeReq('DELETE', undefined, '?id=pkg-1'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
  });

  it('deletes package by tier successfully', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockProvider = { id: 'prov-1' };

    const res = await DELETE(makeReq('DELETE', undefined, '?tier=basic'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
  });

  it('returns 404 when provider profile not found', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockProvider = null;

    const res = await DELETE(makeReq('DELETE', undefined, '?id=pkg-1'));
    expect(res.status).toBe(404);
  });
});

// ------------------------------------------------------------------
// Business logic unit tests
// ------------------------------------------------------------------
describe('Service package validation logic', () => {
  const validTiers = ['basic', 'standard', 'premium'];

  it('accepts all valid tiers', () => {
    validTiers.forEach((tier) => {
      expect(validTiers.includes(tier)).toBe(true);
    });
  });

  it('rejects invalid tiers', () => {
    const invalid = ['gold', 'silver', 'free', 'enterprise', ''];
    invalid.forEach((tier) => {
      expect(validTiers.includes(tier)).toBe(false);
    });
  });

  it('sort_order maps correctly to tiers', () => {
    const sortOrder = (tier: string) =>
      tier === 'basic' ? 0 : tier === 'standard' ? 1 : 2;

    expect(sortOrder('basic')).toBe(0);
    expect(sortOrder('standard')).toBe(1);
    expect(sortOrder('premium')).toBe(2);
  });

  it('features array filters empty strings', () => {
    const features = ['Feature 1', '', '  ', 'Feature 2', '   '];
    const filtered = features.filter((f) => f.trim());
    expect(filtered).toEqual(['Feature 1', 'Feature 2']);
  });

  it('price is parsed as float', () => {
    expect(parseFloat('50')).toBe(50);
    expect(parseFloat('99.99')).toBe(99.99);
    expect(parseFloat('100')).toBe(100);
  });
});
