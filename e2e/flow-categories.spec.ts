import { test, expect } from '@playwright/test';

// User Story: A visitor browses service categories from the homepage
// or categories page, clicks into a category, and sees related providers.

test.describe('Visitor browses categories', () => {
  test('homepage shows category links that navigate to /categories/*', async ({ page }) => {
    await page.goto('/');

    // Homepage should have category links (nav, body, or footer)
    const categoryLinks = page.locator('a[href^="/categories"]');
    const count = await categoryLinks.count();
    expect(count).toBeGreaterThan(0);
  });

  test('header nav links to /categories page', async ({ page }) => {
    await page.goto('/');

    const categoriesLink = page.locator('header nav a[href="/categories"]').first();
    await expect(categoriesLink).toBeVisible();
    await categoriesLink.click();

    await expect(page).toHaveURL(/\/categories/);
    await expect(page.locator('h1')).toBeVisible();
  });

  test('categories page shows a grid of category cards', async ({ page }) => {
    await page.goto('/categories');

    await expect(page.locator('h1')).toBeVisible();

    // Wait for categories to load
    await page.waitForTimeout(3000);

    // Should have clickable category items
    const categoryLinks = page.locator('a[href^="/categories/"]');
    const count = await categoryLinks.count();
    expect(count).toBeGreaterThan(0);
  });

  test('clicking a category navigates to its detail page', async ({ page }) => {
    await page.goto('/categories');
    await page.waitForTimeout(3000);

    const firstCategory = page.locator('a[href^="/categories/"]').first();
    const href = await firstCategory.getAttribute('href');
    expect(href).toBeTruthy();

    await firstCategory.click();
    await expect(page).toHaveURL(new RegExp(href!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), { timeout: 10000 });

    // Category detail should show heading and content
    await expect(page.locator('h1').first()).toBeVisible();
  });

  test('category detail page shows providers or requests', async ({ page }) => {
    await page.goto('/categories');
    await page.waitForTimeout(3000);

    const firstCategory = page.locator('a[href^="/categories/"]').first();
    if ((await firstCategory.count()) > 0) {
      await firstCategory.click();
      await page.waitForTimeout(3000);

      // Should have some content (providers or requests listed)
      const body = await page.locator('body').textContent();
      expect(body!.length).toBeGreaterThan(200);
    }
  });
});
