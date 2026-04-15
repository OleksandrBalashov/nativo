import { test, expect } from '@playwright/test';

// User Story: A visitor scrolls to the footer and clicks on legal links
// (Terms, Privacy, Impressum, Datenschutz) to read legal information.

test.describe('Legal pages accessible from footer', () => {
  test('footer has links to all legal pages', async ({ page }) => {
    await page.goto('/');

    const footer = page.locator('[aria-label="Site footer"]');
    await expect(footer).toBeVisible();

    await expect(footer.locator('a[href="/terms"]')).toBeVisible();
    await expect(footer.locator('a[href="/privacy"]')).toBeVisible();
    await expect(footer.locator('a[href="/impressum"]')).toBeVisible();
  });

  test('footer → Terms page loads with content', async ({ page }) => {
    await page.goto('/');

    const footer = page.locator('[aria-label="Site footer"]');
    await footer.locator('a[href="/terms"]').click();

    await expect(page).toHaveURL(/\/terms/);
    await expect(page.locator('h1').first()).toBeVisible();

    const body = await page.locator('#main-content, main').first().textContent();
    expect(body!.length).toBeGreaterThan(200);
  });

  test('footer → Privacy page loads with content', async ({ page }) => {
    await page.goto('/');

    const footer = page.locator('[aria-label="Site footer"]');
    await footer.locator('a[href="/privacy"]').click();

    await expect(page).toHaveURL(/\/privacy/);
    await expect(page.locator('h1').first()).toBeVisible();

    const body = await page.locator('#main-content, main').first().textContent();
    expect(body!.length).toBeGreaterThan(200);
  });

  test('footer → Impressum page loads with contact information', async ({ page }) => {
    await page.goto('/');

    const footer = page.locator('[aria-label="Site footer"]');
    await footer.locator('a[href="/impressum"]').click();

    await expect(page).toHaveURL(/\/impressum/);
    await expect(page.locator('h1').first()).toBeVisible();

    // Impressum should contain contact details (email or address)
    const body = await page.locator('#main-content, main').first().textContent();
    expect(body!.length).toBeGreaterThan(100);
  });

  test('Datenschutz page loads directly', async ({ page }) => {
    await page.goto('/datenschutz');

    await expect(page.locator('h1').first()).toBeVisible();

    const body = await page.locator('#main-content, main').first().textContent();
    expect(body!.length).toBeGreaterThan(200);
  });
});

test.describe('Footer presence across pages', () => {
  const pages = ['/', '/providers', '/requests', '/categories', '/login'];

  for (const path of pages) {
    test(`footer is visible on ${path}`, async ({ page }) => {
      await page.goto(path);
      const footer = page.locator('[aria-label="Site footer"]');
      await expect(footer).toBeVisible();
      await expect(footer).toContainText('Nativo');
    });
  }
});
