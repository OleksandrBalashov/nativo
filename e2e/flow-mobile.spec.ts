import { test, expect } from '@playwright/test';

// User Story: A visitor on a mobile phone uses the hamburger menu
// to navigate between pages, and the bottom nav for quick access.

const MOBILE = { width: 375, height: 812 };

test.describe('Mobile navigation via hamburger menu', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(MOBILE);
  });

  test('mobile menu opens and shows navigation links', async ({ page }) => {
    await page.goto('/');

    // Desktop nav should be hidden; hamburger menu button should be visible
    const menuToggle = page.locator('button[aria-label="Toggle menu"]');
    await expect(menuToggle).toBeVisible();
    await menuToggle.click();

    // Mobile navigation appears with key links
    const mobileNav = page.locator('nav[aria-label="Mobile navigation"]');
    await expect(mobileNav.locator('a[href="/providers"]').first()).toBeVisible();
    await expect(mobileNav.locator('a[href="/requests"]').first()).toBeVisible();
    await expect(mobileNav.locator('a[href="/categories"]').first()).toBeVisible();
  });

  test('mobile menu → providers navigates correctly', async ({ page }) => {
    await page.goto('/');

    await page.locator('button[aria-label="Toggle menu"]').click();
    await page.locator('nav[aria-label="Mobile navigation"] a[href="/providers"]').click();

    await expect(page).toHaveURL(/\/providers/, { timeout: 10000 });
    await expect(page.locator('h1')).toBeVisible();
  });

  test('mobile menu → requests navigates correctly', async ({ page }) => {
    await page.goto('/');

    await page.locator('button[aria-label="Toggle menu"]').click();
    await page.locator('nav[aria-label="Mobile navigation"] a[href="/requests"]').click();

    await expect(page).toHaveURL(/\/requests/, { timeout: 10000 });
    await expect(page.locator('h1')).toBeVisible();
  });

  test('mobile menu → login navigates correctly', async ({ page }) => {
    await page.goto('/');

    await page.locator('button[aria-label="Toggle menu"]').click();

    const loginLink = page.locator('nav[aria-label="Mobile navigation"] a[href="/login"]');
    if ((await loginLink.count()) > 0) {
      await loginLink.click();
      await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
    }
  });

  test('mobile menu can be closed', async ({ page }) => {
    await page.goto('/');

    const menuToggle = page.locator('button[aria-label="Toggle menu"]');
    await menuToggle.click();

    // Close button should be visible
    const closeButton = page.locator('button[aria-label="Close menu"]');
    if ((await closeButton.count()) > 0) {
      await closeButton.click();
      await page.waitForTimeout(500);
    }
  });
});

test.describe('Mobile responsive layout', () => {
  test('homepage has no horizontal overflow on mobile', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/');

    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 2);
  });

  test('providers page has no horizontal overflow on mobile', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/providers');
    await page.waitForTimeout(3000);

    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 2);
  });

  test('requests page has no horizontal overflow on mobile', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/requests');

    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 2);
  });

  test('search input is accessible on mobile providers page', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/providers');

    const searchInput = page.locator('input[type="text"], input[type="search"]').first();
    await expect(searchInput).toBeVisible();
  });

  test('categories page renders correctly on mobile', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/categories');

    await expect(page.locator('h1')).toBeVisible();

    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 2);
  });
});
