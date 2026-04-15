import { test, expect } from '@playwright/test';

// User Story: A visitor switches the site language using the language
// switcher in the header. The UI should update to the selected language.

test.describe('Language switching', () => {
  test('language switcher is visible in header', async ({ page }) => {
    await page.goto('/');

    const switcher = page.locator('button[aria-label="Change language"]');
    await expect(switcher.first()).toBeVisible();
  });

  test('clicking language switcher shows language options', async ({ page }) => {
    await page.goto('/');

    const switcher = page.locator('button[aria-label="Change language"]').first();
    await switcher.click();

    // Should show at least Deutsch and English options
    await expect(page.locator('button', { hasText: 'Deutsch' })).toBeVisible();
    await expect(page.locator('button', { hasText: 'English' })).toBeVisible();
  });

  test('switching to German changes the UI language', async ({ page }) => {
    await page.goto('/');

    const switcher = page.locator('button[aria-label="Change language"]').first();
    await switcher.click();

    await page.locator('button', { hasText: 'Deutsch' }).click();
    await page.waitForTimeout(1000);

    // The page content should now contain German text
    const body = await page.locator('body').textContent();
    // Common German words that would appear on the homepage
    expect(body).toMatch(/Finden|Anbieter|Dienstleistung|Sprache|Suche/i);
  });

  test('switching to English changes the UI language', async ({ page }) => {
    await page.goto('/');

    const switcher = page.locator('button[aria-label="Change language"]').first();
    await switcher.click();

    await page.locator('button', { hasText: 'English' }).click();
    await page.waitForTimeout(1000);

    const body = await page.locator('body').textContent();
    expect(body).toMatch(/Find|Provider|Service|Search/i);
  });

  test('language persists when navigating to another page', async ({ page }) => {
    await page.goto('/');

    // Switch to English
    const switcher = page.locator('button[aria-label="Change language"]').first();
    await switcher.click();
    await page.locator('button', { hasText: 'English' }).click();
    await page.waitForTimeout(1000);

    // Navigate to providers
    await page.goto('/providers');
    await page.waitForTimeout(1000);

    const body = await page.locator('body').textContent();
    expect(body).toMatch(/Provider|Search|Filter/i);
  });

  test('login page renders correctly regardless of language', async ({ page }) => {
    await page.goto('/login');

    // These form elements should always be present
    await expect(page.locator('input[placeholder="your@email.com"]')).toBeVisible();
    await expect(page.locator('input[placeholder="••••••••"]')).toBeVisible();
    await expect(page.locator('#main-content button[type="submit"], main > div > div button[type="submit"]').first()).toBeVisible();
  });
});
