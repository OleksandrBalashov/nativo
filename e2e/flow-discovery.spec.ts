import { test, expect } from '@playwright/test';

// User Story: A visitor lands on the homepage, searches for a service,
// browses the provider list, applies filters, and views a provider's profile.

test.describe('Visitor discovers a provider via homepage search', () => {
  test('homepage → search → provider list → provider detail', async ({ page }) => {
    // 1. Land on homepage
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();

    // 2. Type a search query into the hero search bar
    const searchInput = page.locator('input[role="combobox"], input[type="search"], input[type="text"]').first();
    await expect(searchInput).toBeVisible();
    await searchInput.fill('electrician');
    await searchInput.press('Enter');

    // 3. Should navigate to /providers with search param
    await expect(page).toHaveURL(/\/providers\?search=electrician/, { timeout: 10000 });

    // 4. Provider list page should show results or empty state
    await expect(page.locator('h1')).toBeVisible();
    await page.waitForTimeout(3000);
    const body = await page.locator('body').textContent();
    expect(body!.length).toBeGreaterThan(100);
  });

  test('provider list page loads with filters and search', async ({ page }) => {
    await page.goto('/providers');

    // Page heading is visible
    await expect(page.locator('h1')).toBeVisible();

    // Search input is present
    const searchInput = page.locator('input[type="text"], input[type="search"]').first();
    await expect(searchInput).toBeVisible();

    // Filter area is present (custom select components render as divs)
    const filterArea = page.locator('[class*="filter"], [class*="rounded-2xl"]').first();
    await expect(filterArea).toBeVisible();

    // Map link is available
    const mapLink = page.locator('a[href^="/providers/map"]');
    await expect(mapLink).toBeVisible();
  });

  test('searching on providers page updates URL', async ({ page }) => {
    await page.goto('/providers');

    const searchInput = page.getByPlaceholder(/ключовим словом|keyword/i);
    await searchInput.fill('plumber');
    await searchInput.press('Enter');

    await expect(page).toHaveURL(/search=/, { timeout: 10000 });
  });

  test('empty search shows no-results state', async ({ page }) => {
    await page.goto('/providers');

    const searchInput = page.locator('input[type="text"], input[type="search"]').first();
    await searchInput.fill('zzzznonexistentqueryxyz123456');
    await page.waitForTimeout(2000);

    const body = await page.locator('body').textContent();
    expect(body).toMatch(/не знайдено|0|No results|Нічого/i);
  });

  test('clicking a provider card navigates to provider detail', async ({ page }) => {
    await page.goto('/providers');
    await page.waitForTimeout(3000);

    // Provider cards are links to /providers/<uuid> — exclude /providers/map
    const providerLinks = page.locator('a[href^="/providers/"]:not([href="/providers/map"])');
    const linkCount = await providerLinks.count();

    if (linkCount > 0) {
      const href = await providerLinks.first().getAttribute('href');
      await providerLinks.first().click();
      await expect(page).toHaveURL(new RegExp(href!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), { timeout: 10000 });

      // Provider detail page should show provider info
      await expect(page.locator('h1').first()).toBeVisible();
    }
  });
});

test.describe('Visitor navigates to providers from header', () => {
  test('header link navigates to /providers', async ({ page }) => {
    await page.goto('/');

    const providersLink = page.locator('header nav a[href="/providers"]').first();
    await expect(providersLink).toBeVisible();
    await providersLink.click();

    await expect(page).toHaveURL(/\/providers/);
    await expect(page.locator('h1')).toBeVisible();
  });
});
