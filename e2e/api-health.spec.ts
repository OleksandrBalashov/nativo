import { test, expect } from '@playwright/test';

// Verify that key API endpoints are responding correctly.

test.describe('API health checks', () => {
  test('GET /api/health returns 200', async ({ request }) => {
    const response = await request.get('/api/health');
    expect(response.status()).toBe(200);
  });

  test('GET /api/providers returns 200 with data', async ({ request }) => {
    const response = await request.get('/api/providers');
    expect(response.status()).toBe(200);

    const data = await response.json();
    expect(data).toBeTruthy();
  });

  test('GET /api/requests returns 200 with data', async ({ request }) => {
    const response = await request.get('/api/requests');
    expect(response.status()).toBe(200);

    const data = await response.json();
    expect(data).toBeTruthy();
  });

  test('GET /api/search/suggestions returns 200', async ({ request }) => {
    const response = await request.get('/api/search/suggestions?q=test');
    expect(response.status()).toBe(200);
  });

  test('protected API without auth returns 401', async ({ request }) => {
    const response = await request.get('/api/users/me');
    expect([401, 403]).toContain(response.status());
  });
});
