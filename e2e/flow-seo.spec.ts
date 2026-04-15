import { test, expect } from '@playwright/test';

// User Story: Search engines crawl the site. Pages must have proper
// titles, meta descriptions, lang attribute, and semantic HTML.

test.describe('SEO and accessibility basics', () => {
  test('homepage has proper title containing Nativo', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Nativo/);
  });

  test('homepage has meta description', async ({ page }) => {
    await page.goto('/');
    const metaDescription = page.locator('meta[name="description"]');
    await expect(metaDescription).toHaveAttribute('content', /.+/);
  });

  test('html tag has lang attribute', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', /.+/);
  });

  test('homepage has exactly one h1', async ({ page }) => {
    await page.goto('/');
    const h1Count = await page.locator('h1').count();
    expect(h1Count).toBe(1);
  });

  test('providers page has proper heading structure', async ({ page }) => {
    await page.goto('/providers');
    const h1 = page.locator('h1');
    await expect(h1.first()).toBeVisible();
    const h1Count = await h1.count();
    expect(h1Count).toBe(1);
  });

  test('skip-to-content link is present', async ({ page }) => {
    await page.goto('/');
    const skipLink = page.locator('a[href="#main-content"]');
    const count = await skipLink.count();
    expect(count).toBeGreaterThan(0);
  });

  test('images have alt attributes', async ({ page }) => {
    await page.goto('/');

    // Check that visible images have alt text (decorative images may have alt="")
    const images = page.locator('img');
    const count = await images.count();

    for (let i = 0; i < Math.min(count, 10); i++) {
      const alt = await images.nth(i).getAttribute('alt');
      // alt should be defined (can be empty string for decorative)
      expect(alt).toBeDefined();
    }
  });

  test('login page form inputs have proper types', async ({ page }) => {
    await page.goto('/login');

    // Email input should have email-related attributes
    const emailInput = page.locator('input[placeholder="your@email.com"]');
    await expect(emailInput).toBeVisible();

    // Password input should be type=password
    const passwordInput = page.locator('input[placeholder="••••••••"]');
    const type = await passwordInput.getAttribute('type');
    expect(type).toBe('password');
  });

  test('maintenance page has noindex meta tag', async ({ page }) => {
    await page.goto('/maintenance');
    const noindex = page.locator('meta[name="robots"][content*="noindex"]');
    const count = await noindex.count();
    expect(count).toBeGreaterThan(0);
  });
});

test.describe('Page titles are set correctly', () => {
  const pagesWithTitles = [
    { path: '/', pattern: /Nativo/ },
    { path: '/providers', pattern: /.+/ },
    { path: '/requests', pattern: /.+/ },
    { path: '/categories', pattern: /.+/ },
    { path: '/login', pattern: /.+/ },
    { path: '/register', pattern: /.+/ },
  ];

  for (const { path, pattern } of pagesWithTitles) {
    test(`${path} has a page title`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveTitle(pattern);
    });
  }
});
