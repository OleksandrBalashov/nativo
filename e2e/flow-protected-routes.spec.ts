import { test, expect } from '@playwright/test';

// User Story: An unauthenticated user tries to access protected pages
// and is redirected to /login each time.

const protectedRoutes = [
  '/profile',
  '/my-requests',
  '/messages',
  '/favorites',
  '/bookings',
  '/notifications',
  '/requests/new',
  '/become-provider',
  '/provider/edit',
];

test.describe('Protected routes redirect to login', () => {
  for (const route of protectedRoutes) {
    test(`${route} redirects unauthenticated users to /login`, async ({ page }) => {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login/, { timeout: 15000 });
    });
  }
});

test.describe('Admin routes redirect to login', () => {
  test('/admin redirects unauthenticated users to /login', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login/, { timeout: 15000 });
  });
});
